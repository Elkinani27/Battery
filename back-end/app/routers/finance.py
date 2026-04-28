"""Finance Router: Cash Transactions & Expenses."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import date, datetime
from decimal import Decimal

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.models.users import Worker, WorkerRole
from app.models.finance import (
    CashTransaction, Expense, DailyCashBalance, FinancialPeriod,
    PeriodStatus, TxnDirection, TxnMethod,
)
from app.models.core_inventory import Material
from app.models.supply_chain import SupplierLedger
from app.schemas.finance import (
    CashTxnCreate, CashTxnResponse,
    ExpenseCreate, ExpenseResponse,
    DailyCashResponse, CloseDrawerRequest,
    TransferCreate,
)
from app.utils.activity import log_activity

router = APIRouter()


def _get_current_period(db: Session) -> FinancialPeriod:
    """Get or create the current month's financial period."""
    today = date.today()
    period = db.query(FinancialPeriod).filter(
        FinancialPeriod.start_date <= today,
        FinancialPeriod.end_date >= today,
    ).first()
    if not period:
        first_day = today.replace(day=1)
        if today.month == 12:
            last_day = today.replace(year=today.year + 1, month=1, day=1)
        else:
            last_day = today.replace(month=today.month + 1, day=1)
        period = FinancialPeriod(
            period_label=today.strftime("%Y-%m"),
            start_date=first_day,
            end_date=last_day,
            status=PeriodStatus.open,
        )
        db.add(period)
        db.commit()
        db.refresh(period)
    return period


# ══════════════════════════════════════════════════════════
#  Cash Transactions
# ══════════════════════════════════════════════════════════
@router.get("/cash", response_model=List[CashTxnResponse])
def list_cash_transactions(
    skip: int = 0, limit: int = 50,
    direction: str = None,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    q = db.query(CashTransaction)
    if direction:
        q = q.filter(CashTransaction.direction == direction)
    return q.order_by(CashTransaction.id.desc()).offset(skip).limit(limit).all()


@router.post("/cash", response_model=CashTxnResponse, status_code=201)
def create_cash_transaction(
    data: CashTxnCreate,
    db: Session = Depends(get_db),
    current_user: Worker = require_role(WorkerRole.admin),
):
    period = _get_current_period(db)
    txn = CashTransaction(
        period_id=period.id,
        direction=data.direction,
        category=data.category,
        amount=data.amount,
        method=data.method,
        ref_type=data.ref_type,
        ref_id=data.ref_id,
        description=data.description,
        txn_date=data.txn_date,
        recorded_by=current_user.id,
        created_at=datetime.utcnow(),
    )
    db.add(txn)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="cash_transaction", entity_id=txn.id, new_value={"direction": data.direction, "category": data.category, "amount": float(data.amount)})
    db.commit()
    db.refresh(txn)
    return txn


@router.post("/transfer", status_code=201)
def transfer_funds(
    data: TransferCreate,
    db: Session = Depends(get_db),
    current_user: Worker = require_role(WorkerRole.admin),
):
    if data.source_method == data.target_method:
        raise HTTPException(status_code=400, detail="وسيلة السحب يجب أن تختلف عن وسيلة الإيداع")
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail="المبلغ يجب أن يكون أكبر من صفر")

    period = _get_current_period(db)
    now = datetime.utcnow()
    txn_date = data.txn_date or date.today()

    # 1. OUT from source
    txn_out = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category="transfer",
        amount=data.amount,
        method=data.source_method,
        ref_type="transfer",
        description=data.description or f"تحويل رصيد إلى {data.target_method}",
        txn_date=txn_date,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn_out)

    # 2. IN to target
    txn_in = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.in_,
        category="transfer",
        amount=data.amount,
        method=data.target_method,
        ref_type="transfer",
        description=data.description or f"استلام تحويل من {data.source_method}",
        txn_date=txn_date,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn_in)

    db.commit()

    log_activity(
        db=db, 
        worker_id=current_user.id, 
        action="transfer", 
        entity_type="cash_transaction", 
        new_value={
            "amount": float(data.amount), 
            "from": data.source_method, 
            "to": data.target_method
        }
    )
    db.commit()
    
    return {"status": "success", "message": "تم تحويل الرصيد بنجاح"}


# ══════════════════════════════════════════════════════════
#  Salaries — صرف الرواتب لجميع الموظفين (شركاء أو غير شركاء)
# ══════════════════════════════════════════════════════════
@router.post("/salary", status_code=201)
def pay_salary(
    data: dict,
    db: Session = Depends(get_db),
    current_user: Worker = require_role(WorkerRole.admin),
):
    """صرف راتب لأي موظف — يُنشئ CashTransaction مباشرة."""
    worker_id = data.get("worker_id")
    amount = Decimal(str(data.get("amount", 0)))
    method = data.get("method", "كاش")
    notes = data.get("notes", "")

    if amount <= 0:
        raise HTTPException(status_code=400, detail="المبلغ يجب أن يكون أكبر من صفر")

    worker = db.query(Worker).filter(Worker.id == worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="الموظف غير موجود")

    period = _get_current_period(db)
    now = datetime.utcnow()
    today = date.today()

    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category="salary",
        amount=amount,
        method=method,
        ref_type="worker_salary",
        ref_id=worker_id,
        description=notes or f"راتب: {worker.name}",
        txn_date=today,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)

    log_activity(
        db=db, worker_id=current_user.id, action="pay_salary",
        entity_type="worker", entity_id=worker_id,
        new_value={"amount": float(amount), "name": worker.name, "method": method}
    )
    db.commit()

    return {
        "id": txn.id,
        "worker_id": worker_id,
        "worker_name": worker.name,
        "amount": float(amount),
        "method": method,
        "txn_date": str(today),
    }


@router.get("/salaries")
def list_salaries(
    month: str = None,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    """جلب الرواتب المصروفة — يمكن الفلترة حسب الشهر (format: 2026-04)."""
    q = db.query(CashTransaction).filter(
        CashTransaction.category == "salary",
        CashTransaction.ref_type == "worker_salary",
    )

    if month:
        try:
            y, m = month.split("-")
            from calendar import monthrange
            first_day = date(int(y), int(m), 1)
            last_day = date(int(y), int(m), monthrange(int(y), int(m))[1])
            q = q.filter(CashTransaction.txn_date.between(first_day, last_day))
        except (ValueError, IndexError):
            pass

    txns = q.order_by(CashTransaction.id.desc()).all()

    result = []
    for t in txns:
        worker = db.query(Worker).filter(Worker.id == t.ref_id).first()
        result.append({
            "id": t.id,
            "worker_id": t.ref_id,
            "worker_name": worker.name if worker else f"#{t.ref_id}",
            "amount": float(t.amount),
            "method": t.method,
            "txn_date": str(t.txn_date),
            "description": t.description,
            "created_at": t.created_at.isoformat() if t.created_at else None,
        })
    return result


# ══════════════════════════════════════════════════════════
#  Expenses
# ══════════════════════════════════════════════════════════
@router.get("/expenses", response_model=List[ExpenseResponse])
def list_expenses(
    skip: int = 0, limit: int = 50,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    return (
        db.query(Expense)
        .order_by(Expense.expense_date.desc())
        .offset(skip).limit(limit).all()
    )


@router.post("/expenses", response_model=ExpenseResponse, status_code=201)
def create_expense(
    data: ExpenseCreate,
    db: Session = Depends(get_db),
    current_user: Worker = require_role(WorkerRole.admin),
):
    period = _get_current_period(db)

    # Create the backing cash transaction
    cash_txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category=data.category,
        amount=data.amount,
        method=data.method,
        ref_type="expense",
        description=data.description,
        txn_date=data.expense_date,
        recorded_by=current_user.id,
        created_at=datetime.utcnow(),
    )
    db.add(cash_txn)
    db.flush()

    expense = Expense(
        cash_txn_id=cash_txn.id,
        preset_id=data.preset_id,
        recorded_by=current_user.id,
        category=data.category,
        amount=data.amount,
        description=data.description,
        expense_date=data.expense_date,
        is_recurring=data.is_recurring,
    )
    db.add(expense)
    db.commit()
    db.refresh(expense)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="expense", entity_id=expense.id, new_value={"category": data.category, "amount": float(data.amount)})
    db.commit()
    return expense


# ══════════════════════════════════════════════════════════
#  Daily Cash Balance
# ══════════════════════════════════════════════════════════
@router.get("/daily-cash", response_model=List[DailyCashResponse])
def list_daily_cash(
    skip: int = 0, limit: int = 30,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    return (
        db.query(DailyCashBalance)
        .order_by(DailyCashBalance.balance_date.desc())
        .offset(skip).limit(limit).all()
    )


def _compute_method_opening_balance(db: Session, target_date: date, method: str) -> Decimal:
    """
    Computes the accurate opening balance for a given method on a target_date.
    It takes the last formally closed balance, and adds the net of all transactions
    that occurred between that close date and the target_date.
    If no closed balance exists, it sums up all transactions prior to the target_date.
    """
    last_close = db.query(DailyCashBalance).filter(
        DailyCashBalance.balance_date < target_date,
        DailyCashBalance.method == method
    ).order_by(DailyCashBalance.balance_date.desc()).first()
    
    if last_close:
        base = last_close.actual_closing if last_close.actual_closing is not None else last_close.expected_closing
        unclosed = db.query(CashTransaction).filter(
            func.date(CashTransaction.txn_date) > last_close.balance_date,
            func.date(CashTransaction.txn_date) < target_date,
            CashTransaction.method == method
        ).all()
    else:
        base = Decimal("0.0")
        unclosed = db.query(CashTransaction).filter(
            func.date(CashTransaction.txn_date) < target_date,
            CashTransaction.method == method
        ).all()
        
    net_unclosed = sum(t.amount for t in unclosed if t.direction == TxnDirection.in_) - sum(t.amount for t in unclosed if t.direction == TxnDirection.out)
    return base + net_unclosed


@router.get("/daily-cash/today")
def get_daily_cash_today(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    from app.models.settings import AppSettings
    import json
    today = date.today()
    
    app_setting = db.query(AppSettings).filter(AppSettings.key == "payment_methods").first()
    methods = ["كاش", "فودافون كاش", "إنستاباي"]
    if app_setting and app_setting.value:
        try: methods = json.loads(app_setting.value)
        except: pass
        
    result = {}

    for method in methods:
        txns = db.query(CashTransaction).filter(
            func.date(CashTransaction.txn_date) == today,
            CashTransaction.method == method
        ).all()
        total_in = sum(t.amount for t in txns if t.direction == TxnDirection.in_)
        total_out = sum(t.amount for t in txns if t.direction == TxnDirection.out)

        daily_balance = db.query(DailyCashBalance).filter(
            DailyCashBalance.balance_date == today,
            DailyCashBalance.method == method
        ).first()
        
        if daily_balance:
            opening = daily_balance.opening_balance
        else:
            opening = _compute_method_opening_balance(db, today, method)

        result[method] = {
            "opening": opening,
            "total_in": total_in,
            "total_out": total_out,
            "expected_closing": opening + total_in - total_out
        }

    return result


@router.post("/daily-cash/close")
def close_daily_drawer(
    data: CloseDrawerRequest,
    db: Session = Depends(get_db),
    current_user: Worker = require_role(WorkerRole.admin),
):
    today = date.today()
    method = data.method

    daily_balance = db.query(DailyCashBalance).filter(
        DailyCashBalance.balance_date == today,
        DailyCashBalance.method == method
    ).first()
    
    txns = db.query(CashTransaction).filter(
        func.date(CashTransaction.txn_date) == today,
        CashTransaction.method == method
    ).all()
    total_in = sum(t.amount for t in txns if t.direction == TxnDirection.in_)
    total_out = sum(t.amount for t in txns if t.direction == TxnDirection.out)
    
    if daily_balance:
        opening = daily_balance.opening_balance
    else:
        opening = _compute_method_opening_balance(db, today, method)
        daily_balance = DailyCashBalance(
            balance_date=today,
            method=method,
            opening_balance=opening,
            counted_by=current_user.id
        )
        db.add(daily_balance)
    
    expected = opening + total_in - total_out
    daily_balance.total_in = total_in
    daily_balance.total_out = total_out
    daily_balance.expected_closing = expected
    daily_balance.actual_closing = data.actual_closing
    daily_balance.discrepancy = data.actual_closing - expected
    daily_balance.counted_by = current_user.id
    
    db.commit()
    log_activity(db=db, worker_id=current_user.id, action="close_drawer", entity_type="daily_cash", new_value={"method": method, "actual_closing": float(data.actual_closing), "discrepancy": float(daily_balance.discrepancy)})
    db.commit()
    return {"status": "success", "discrepancy": daily_balance.discrepancy}

# ══════════════════════════════════════════════════════════
#  Dashboard Summary — الميزانية العمومية الكاملة
# ══════════════════════════════════════════════════════════
@router.get("/dashboard-summary")
def get_dashboard_summary(db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    from app.models.supply_chain import LedgerDirection
    from app.models.fixed_assets import FixedAsset
    from app.models.invoices import SaleInvoice, SaleInvoiceStatus
    from app.models.finance import (
        Partner, PartnerWithdrawal, WithdrawalType,
        ReserveAccount, ProfitDistributionMaster,
    )

    # ═══════════════ الأصول ═══════════════

    # 1. Cash
    in_cash = db.query(func.sum(CashTransaction.amount)).filter(
        CashTransaction.direction == TxnDirection.in_
    ).scalar() or Decimal("0.0")
    out_cash = db.query(func.sum(CashTransaction.amount)).filter(
        CashTransaction.direction == TxnDirection.out
    ).scalar() or Decimal("0.0")
    total_cash = in_cash - out_cash

    # 2. Inventory (3 types — raw materials for now, WIP & FG from orders)
    cells = db.query(CellModel).filter(CellModel.is_active == True).all()
    materials = db.query(Material).filter(Material.is_active == True).all()

    raw_materials = Decimal("0.0")
    for c in cells:
        qty = Decimal(str(c.stock_qty)) if c.stock_qty > 0 else Decimal("0.0")
        cost = Decimal(str(c.cost_retail)) if c.cost_retail else Decimal("0.0")
        raw_materials += (qty * cost)
    for m in materials:
        qty = Decimal(str(m.stock_qty)) if m.stock_qty > 0 else Decimal("0.0")
        cost = Decimal(str(m.unit_cost)) if m.unit_cost else Decimal("0.0")
        raw_materials += (qty * cost)

    # WIP = orders in_progress or testing
    from app.models.orders import WorkshopOrder, OrderStatus
    wip = db.query(func.sum(WorkshopOrder.material_cost)).filter(
        WorkshopOrder.status.in_([OrderStatus.in_progress, OrderStatus.testing])
    ).scalar() or Decimal("0.0")

    # Finished Goods = completed but not yet delivered/invoiced
    finished_goods = db.query(func.sum(WorkshopOrder.material_cost)).filter(
        WorkshopOrder.status == OrderStatus.completed
    ).scalar() or Decimal("0.0")

    total_inventory = raw_materials + wip + finished_goods

    # 3. Fixed Assets (net book value)
    fixed_assets_value = db.query(func.sum(FixedAsset.current_value)).filter(
        FixedAsset.is_active == True
    ).scalar() or Decimal("0.0")

    # 4. Accounts Receivable (unpaid/partial invoices)
    accounts_receivable = db.query(func.sum(SaleInvoice.amount_remaining)).filter(
        SaleInvoice.status.in_([SaleInvoiceStatus.unpaid, SaleInvoiceStatus.partial])
    ).scalar() or Decimal("0.0")

    # 5. Reserve Balance
    last_reserve = db.query(ReserveAccount).order_by(ReserveAccount.id.desc()).first()
    reserve_balance = last_reserve.running_balance if last_reserve else Decimal("0.0")

    total_assets = total_cash + total_inventory + fixed_assets_value + accounts_receivable + reserve_balance

    # ═══════════════ الالتزامات ═══════════════

    total_owed = db.query(func.sum(SupplierLedger.amount)).filter(
        SupplierLedger.direction == LedgerDirection.debit
    ).scalar() or Decimal("0.0")
    total_paid_suppliers = db.query(func.sum(SupplierLedger.amount)).filter(
        SupplierLedger.direction == LedgerDirection.credit
    ).scalar() or Decimal("0.0")
    supplier_liabilities = total_owed - total_paid_suppliers

    total_liabilities = supplier_liabilities

    # ═══════════════ حقوق الملكية ═══════════════

    # Capital invested
    capital_invested = db.query(func.sum(Partner.total_invested)).filter(
        Partner.is_active == True
    ).scalar() or Decimal("0.0")

    # Drawings (personal withdrawals only — not salary)
    drawings = db.query(func.sum(PartnerWithdrawal.amount)).filter(
        PartnerWithdrawal.type == WithdrawalType.personal,
    ).scalar() or Decimal("0.0")

    # Retained earnings = total distributed profits (all periods)
    total_distributed = db.query(func.sum(ProfitDistributionMaster.total_distributed)).scalar() or Decimal("0.0")

    total_equity = capital_invested - drawings

    return {
        # الأصول
        "total_cash": total_cash,
        "raw_materials": raw_materials,
        "wip": wip,
        "finished_goods": finished_goods,
        "total_inventory": total_inventory,
        "fixed_assets": fixed_assets_value,
        "accounts_receivable": accounts_receivable,
        "reserve_balance": reserve_balance,
        "total_assets": total_assets,
        # الالتزامات
        "supplier_liabilities": supplier_liabilities,
        "total_liabilities": total_liabilities,
        # حقوق الملكية
        "capital_invested": capital_invested,
        "drawings": drawings,
        "retained_earnings": total_distributed,
        "total_equity": total_equity,
        # ملخص
        "net_worth": total_assets - total_liabilities,
        "calculated_at": datetime.utcnow()
    }
