"""Distribution Router — التوزيع الشامل v6.

GET  /config                → إعدادات التوزيع الحالية (ProfitAllocationConfig)
POST /config                → إنشاء/تحديث إعدادات التوزيع
GET  /overhead              → قائمة مصاريف الأوفرهيد
POST /overhead              → تسجيل مصروف أوفرهيد
GET  /calculate             → حساب تفصيلي (بدون التزام)
POST /approve               → اعتماد التوزيع وإنشاء السجلات
GET  /history               → تاريخ التوزيعات السابقة
GET  /reserve               → رصيد الاحتياطي المتراكم
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import date, datetime
from decimal import Decimal
from typing import List

from app.core.database import get_db
from app.models.finance import (
    Partner, FinancialPeriod, Expense, CashTransaction,
    PeriodStatus, TxnDirection, TxnMethod, WithdrawalType,
    PartnerWithdrawal, ProfitAllocationConfig, ReserveAccount,
    ProfitDistributionMaster, ProfitDistributionDetail,
    OverheadExpense,
)
from app.models.fixed_assets import DepreciationEntry
from app.models.points import EmployeeTaskLog
from app.models.invoices import SaleInvoice, SaleInvoiceStatus
from app.models.orders import WorkshopOrder, OrderStatus
from app.models.users import Worker
from app.schemas.distribution import (
    ProfitAllocationConfigCreate, ProfitAllocationConfigResponse,
    OverheadExpenseCreate, OverheadExpenseResponse,
    DistributionCalculateResult, DistributionApproveRequest,
    ProfitDistributionMasterResponse, ReserveAccountResponse,
)
from app.core.security import get_current_user, require_role
from app.models.users import WorkerRole
from app.utils.activity import log_activity

router = APIRouter()


# ── Helpers ────────────────────────────────────────────────
def _get_current_period(db: Session) -> FinancialPeriod:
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


def _get_active_config(db: Session, as_of: date = None) -> ProfitAllocationConfig:
    """Get the most recent config that is effective on or before `as_of`."""
    if as_of is None:
        as_of = date.today()
    config = db.query(ProfitAllocationConfig).filter(
        ProfitAllocationConfig.effective_from <= as_of
    ).order_by(ProfitAllocationConfig.effective_from.desc()).first()
    if not config:
        # Return a temporary object to avoid 404 errors on first load
        return ProfitAllocationConfig(
            id=0,
            tax_pct=Decimal(0),
            reserve_pct=Decimal(10),
            partner_pool_pct=Decimal(60),
            employee_pool_pct=Decimal(40),
            employee_distribution_method="points",
            effective_from=as_of,
            created_by=0,
            notes="Default auto-generated config"
        )
    return config


# ══════════════════════════════════════════════════════════
#  Config (ProfitAllocationConfig)
# ══════════════════════════════════════════════════════════
@router.get("/config", response_model=ProfitAllocationConfigResponse)
def get_distribution_config(db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    return _get_active_config(db)


@router.post("/config", response_model=ProfitAllocationConfigResponse, status_code=201)
def create_distribution_config(
    data: ProfitAllocationConfigCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """Create a new config version. partner_pool_pct + employee_pool_pct must = 100."""
    if data.partner_pool_pct + data.employee_pool_pct != 100:
        raise HTTPException(
            status_code=400,
            detail="partner_pool_pct + employee_pool_pct must equal 100"
        )
    config = ProfitAllocationConfig(
        tax_pct=data.tax_pct,
        reserve_pct=data.reserve_pct,
        partner_pool_pct=data.partner_pool_pct,
        employee_pool_pct=data.employee_pool_pct,
        employee_distribution_method=data.employee_distribution_method,
        effective_from=data.effective_from,
        created_by=current_user.id,
        notes=data.notes,
    )
    db.add(config)
    db.commit()
    db.refresh(config)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="distribution_config", entity_id=config.id, new_value={"partner_pool_pct": float(config.partner_pool_pct), "employee_pool_pct": float(config.employee_pool_pct)})
    db.commit()
    return config


# ══════════════════════════════════════════════════════════
#  Overhead Expenses
# ══════════════════════════════════════════════════════════
@router.get("/overhead", response_model=List[OverheadExpenseResponse])
def list_overhead(month: str = None, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    q = db.query(OverheadExpense)
    if month:
        # month format: "2025-04"
        try:
            y, m = month.split("-")
            target = date(int(y), int(m), 1)
            q = q.filter(OverheadExpense.expense_month == target)
        except ValueError:
            pass
    return q.order_by(OverheadExpense.id.desc()).all()


@router.post("/overhead", response_model=OverheadExpenseResponse, status_code=201)
def create_overhead(
    data: OverheadExpenseCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """Record an overhead expense (rent, electricity, etc.) + auto CashTxn OUT."""
    period = _get_current_period(db)
    now = datetime.utcnow()

    # Cash out
    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category="overhead",
        amount=data.amount,
        method="cash",
        ref_type="overhead_expense",
        description=f"أوفرهيد: {data.name} — {data.category}",
        txn_date=data.expense_month,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn)
    db.flush()

    overhead = OverheadExpense(
        name=data.name,
        category=data.category,
        amount=data.amount,
        expense_month=data.expense_month,
        cash_txn_id=txn.id,
        period_id=period.id,
        recorded_by=current_user.id,
        notes=data.notes,
        created_at=now,
    )
    db.add(overhead)
    db.commit()
    db.refresh(overhead)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="overhead_expense", entity_id=overhead.id, new_value={"name": data.name, "amount": float(data.amount)})
    db.commit()
    return overhead


# ══════════════════════════════════════════════════════════
#  Calculate (Preview — no commit)
# ══════════════════════════════════════════════════════════
@router.get("/calculate")
def calculate_distribution(period_id: int = None, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    """
    حساب تفصيلي لتوزيع الأرباح — بدون التزام في قاعدة البيانات.
    
    التدفق:
    ① إيرادات (فواتير مدفوعة بالكامل)
    ② (-) COGS (material_cost للطلبات المباعة)
    ③ = إجمالي الربح
    ④ (-) رواتب + أوفرهيد + مصاريف + إهلاك
    ⑤ = صافي الربح
    ⑥ (-) ضرائب (0% حالياً)
    ⑦ (-) احتياطي طوارئ
    ⑧ = ربح قابل للتوزيع
    ⑨ → صندوق شركاء + صندوق موظفين
    ⑩ (-) سلف غير مسوّاة
    ⑪ = صافي مستحق
    """
    if period_id:
        period = db.query(FinancialPeriod).filter(FinancialPeriod.id == period_id).first()
        if not period:
            raise HTTPException(status_code=404, detail="Period not found")
    else:
        period = _get_current_period(db)

    config = _get_active_config(db, as_of=period.start_date)

    # ① Revenue — فقط الفواتير المدفوعة بالكامل في هذه الفترة
    paid_invoices = db.query(SaleInvoice).filter(
        SaleInvoice.status == SaleInvoiceStatus.paid,
        SaleInvoice.invoice_date.between(period.start_date, period.end_date),
    ).all()
    total_revenue = sum(inv.total_amount for inv in paid_invoices)

    # ② COGS — تكلفة البضاعة المباعة (material_cost للطلبات المُباعة)
    delivered_order_ids = [inv.order_id for inv in paid_invoices]
    total_cogs = Decimal(0)
    if delivered_order_ids:
        cogs = db.query(func.sum(WorkshopOrder.material_cost)).filter(
            WorkshopOrder.id.in_(delivered_order_ids)
        ).scalar()
        total_cogs = cogs or Decimal(0)

    # ③ Gross Profit
    gross_profit = total_revenue - total_cogs
    # ④ Operating expenses
    # رواتب فعلية (للموظفين أو الشركاء) — CashTransaction type=salary
    total_salaries = db.query(func.sum(CashTransaction.amount)).filter(
        CashTransaction.category == "salary",
        CashTransaction.ref_type == "worker_salary",
        CashTransaction.txn_date.between(period.start_date, period.end_date),
    ).scalar() or Decimal(0)

    # أوفرهيد
    total_overhead = db.query(func.sum(OverheadExpense.amount)).filter(
        OverheadExpense.expense_month.between(period.start_date, period.end_date),
    ).scalar() or Decimal(0)

    # مصاريف متفرقة (Expense table)
    total_expenses = db.query(func.sum(Expense.amount)).filter(
        Expense.expense_date.between(period.start_date, period.end_date),
    ).scalar() or Decimal(0)

    # إهلاك أصول ثابتة
    total_depreciation = db.query(func.sum(DepreciationEntry.amount)).filter(
        DepreciationEntry.entry_date.between(period.start_date, period.end_date),
    ).scalar() or Decimal(0)

    # ⑤ Net Profit
    net_profit = gross_profit - total_salaries - total_overhead - total_expenses - total_depreciation

    # ⑥ Taxes
    tax_amount = net_profit * (config.tax_pct / 100) if net_profit > 0 else Decimal(0)

    # ⑦ Reserve
    after_tax = net_profit - tax_amount
    reserve_amount = after_tax * (config.reserve_pct / 100) if after_tax > 0 else Decimal(0)

    # ⑧ Distributable
    distributable_profit = after_tax - reserve_amount
    if distributable_profit < 0:
        distributable_profit = Decimal(0)

    # ⑨ Split pools
    partner_pool_amount = distributable_profit * (config.partner_pool_pct / 100)
    employee_pool_amount = distributable_profit * (config.employee_pool_pct / 100)

    # Partner splits (by share_pct from invested capital)
    partners = db.query(Partner).filter(Partner.is_active == True).all()
    partner_splits = []
    for p in partners:
        share = partner_pool_amount * (p.share_pct / 100) if p.share_pct > 0 else Decimal(0)

        # Unsettled advances for this partner
        unsettled = db.query(func.sum(PartnerWithdrawal.amount)).filter(
            PartnerWithdrawal.partner_id == p.id,
            PartnerWithdrawal.type == WithdrawalType.advance,
            PartnerWithdrawal.is_settled == False,
        ).scalar() or Decimal(0)

        deduction = min(unsettled, share)  # لا نخصم أكثر من النصيب
        net = share - deduction

        partner_splits.append({
            "partner_id": p.id,
            "worker_id": p.worker[0].id if hasattr(p, 'worker') and p.worker else None,
            "name": p.name,
            "share_pct": float(p.share_pct),
            "partner_share": float(share),
            "deductions": float(deduction),
            "net_amount": float(net),
        })

    # Employee splits (by approved points)
    approved_logs = db.query(
        EmployeeTaskLog.worker_id,
        func.sum(EmployeeTaskLog.earned_points).label("total_points")
    ).filter(
        EmployeeTaskLog.is_approved == True,
        EmployeeTaskLog.logged_date.between(period.start_date, period.end_date),
    ).group_by(EmployeeTaskLog.worker_id).all()

    total_points = sum(row.total_points for row in approved_logs)
    point_value = (employee_pool_amount / total_points) if total_points > 0 else Decimal(0)

    employee_splits = []
    for row in approved_logs:
        worker = db.query(Worker).filter(Worker.id == row.worker_id).first()
        emp_share = row.total_points * point_value

        # Also check for unsettled advances (employees who are also partners)
        partner_record = getattr(worker, 'partner', None)
        unsettled = Decimal(0)
        if partner_record:
            unsettled = db.query(func.sum(PartnerWithdrawal.amount)).filter(
                PartnerWithdrawal.partner_id == partner_record.id,
                PartnerWithdrawal.type == WithdrawalType.advance,
                PartnerWithdrawal.is_settled == False,
            ).scalar() or Decimal(0)
            # Check if already deducted from partner split
            already_deducted = Decimal(0)
            for ps in partner_splits:
                if ps["partner_id"] == partner_record.id:
                    already_deducted = Decimal(str(ps["deductions"]))
                    break
            unsettled = max(unsettled - already_deducted, Decimal(0))

        deduction = min(unsettled, emp_share)
        net = emp_share - deduction

        employee_splits.append({
            "worker_id": row.worker_id,
            "name": worker.name if worker else f"Worker #{row.worker_id}",
            "points": float(row.total_points),
            "employee_share": float(emp_share),
            "deductions": float(deduction),
            "net_amount": float(net),
        })

    return {
        "period_id": period.id,
        "period_label": period.period_label,
        "config_id": config.id,
        "total_revenue": float(total_revenue),
        "total_cogs": float(total_cogs),
        "gross_profit": float(gross_profit),
        "total_salaries": float(total_salaries),
        "total_overhead": float(total_overhead),
        "total_expenses": float(total_expenses),
        "total_depreciation": float(total_depreciation),
        "net_profit": float(net_profit),
        "tax_amount": float(tax_amount),
        "reserve_amount": float(reserve_amount),
        "distributable_profit": float(distributable_profit),
        "partner_pool_amount": float(partner_pool_amount),
        "employee_pool_amount": float(employee_pool_amount),
        "total_points": float(total_points),
        "point_value": float(point_value),
        "partner_splits": partner_splits,
        "employee_splits": employee_splits,
    }


# ══════════════════════════════════════════════════════════
#  Approve (Commit the distribution)
# ══════════════════════════════════════════════════════════
@router.post("/approve")
def approve_distribution(
    req: DistributionApproveRequest,
    period_id: int = None,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """
    اعتماد التوزيع — يُنشئ:
    1. ProfitDistributionMaster (الملخص)
    2. ProfitDistributionDetail (نصيب كل شخص)
    3. ReserveAccount (الاحتياطي)
    4. تسوية السلف (is_settled = True)
    5. CashTransaction لكل مستحق (دفعة فعلية)
    """
    # Calculate first
    calc = calculate_distribution(period_id=period_id, db=db)
    now = datetime.utcnow()

    if period_id:
        period = db.query(FinancialPeriod).filter(FinancialPeriod.id == period_id).first()
    else:
        period = _get_current_period(db)

    # Check if distribution already exists for this period
    existing = db.query(ProfitDistributionMaster).filter(
        ProfitDistributionMaster.period_id == period.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Distribution already approved for this period")

    config = _get_active_config(db, as_of=period.start_date)

    # Create Master record
    master = ProfitDistributionMaster(
        period_id=period.id,
        config_id=config.id,
        total_revenue=Decimal(str(calc["total_revenue"])),
        total_cogs=Decimal(str(calc["total_cogs"])),
        gross_profit=Decimal(str(calc["gross_profit"])),
        total_salaries=Decimal(str(calc["total_salaries"])),
        total_overhead=Decimal(str(calc["total_overhead"])),
        total_expenses=Decimal(str(calc["total_expenses"])),
        total_depreciation=Decimal(str(calc["total_depreciation"])),
        net_profit=Decimal(str(calc["net_profit"])),
        tax_amount=Decimal(str(calc["tax_amount"])),
        reserve_amount=Decimal(str(calc["reserve_amount"])),
        distributable_profit=Decimal(str(calc["distributable_profit"])),
        partner_pool_amount=Decimal(str(calc["partner_pool_amount"])),
        employee_pool_amount=Decimal(str(calc["employee_pool_amount"])),
        total_points=Decimal(str(calc["total_points"])),
        point_value=Decimal(str(calc["point_value"])),
        total_deductions=Decimal(0),
        total_distributed=Decimal(0),
        approved_by=current_user.id,
        approved_at=now,
        notes=req.notes,
    )
    db.add(master)
    db.flush()

    total_deductions_sum = Decimal(0)
    total_distributed_sum = Decimal(0)

    # Process Partner splits
    for ps in calc["partner_splits"]:
        net = Decimal(str(ps["net_amount"]))
        ded = Decimal(str(ps["deductions"]))
        gross = Decimal(str(ps["partner_share"]))

        # Create CashTransaction for payout if net > 0
        cash_txn_id = None
        if net > 0:
            txn = CashTransaction(
                period_id=period.id,
                direction=TxnDirection.out,
                category="profit_distribution",
                amount=net,
                method="cash",
                ref_type="profit_distribution",
                ref_id=master.id,
                description=f"توزيع أرباح شركاء: {ps['name']}",
                txn_date=date.today(),
                recorded_by=current_user.id,
                created_at=now,
            )
            db.add(txn)
            db.flush()
            cash_txn_id = txn.id

        detail = ProfitDistributionDetail(
            distribution_id=master.id,
            worker_id=ps.get("worker_id") or 0,
            partner_id=ps["partner_id"],
            cash_txn_id=cash_txn_id,
            partner_share=gross,
            employee_points=Decimal(0),
            employee_share=Decimal(0),
            gross_amount=gross,
            deductions=ded,
            net_amount=net,
            is_paid=True if net > 0 else False,
            paid_at=now if net > 0 else None,
        )
        db.add(detail)

        total_deductions_sum += ded
        total_distributed_sum += net

        # Settle advances for this partner
        if ded > 0:
            remaining_ded = ded
            unsettled = db.query(PartnerWithdrawal).filter(
                PartnerWithdrawal.partner_id == ps["partner_id"],
                PartnerWithdrawal.type == WithdrawalType.advance,
                PartnerWithdrawal.is_settled == False,
            ).order_by(PartnerWithdrawal.withdrawal_date.asc()).all()
            for adv in unsettled:
                if remaining_ded <= 0:
                    break
                adv.is_settled = True
                adv.settled_in_distribution_id = master.id
                adv.settled_at = now
                remaining_ded -= adv.amount

    # Process Employee splits
    for es in calc["employee_splits"]:
        net = Decimal(str(es["net_amount"]))
        ded = Decimal(str(es["deductions"]))
        emp_share = Decimal(str(es["employee_share"]))

        cash_txn_id = None
        if net > 0:
            txn = CashTransaction(
                period_id=period.id,
                direction=TxnDirection.out,
                category="profit_distribution",
                amount=net,
                method="cash",
                ref_type="profit_distribution",
                ref_id=master.id,
                description=f"توزيع أرباح موظفين: {es['name']}",
                txn_date=date.today(),
                recorded_by=current_user.id,
                created_at=now,
            )
            db.add(txn)
            db.flush()
            cash_txn_id = txn.id

        detail = ProfitDistributionDetail(
            distribution_id=master.id,
            worker_id=es["worker_id"],
            partner_id=None,
            cash_txn_id=cash_txn_id,
            partner_share=Decimal(0),
            employee_points=Decimal(str(es["points"])),
            employee_share=emp_share,
            gross_amount=emp_share,
            deductions=ded,
            net_amount=net,
            is_paid=True if net > 0 else False,
            paid_at=now if net > 0 else None,
        )
        db.add(detail)

        total_deductions_sum += ded
        total_distributed_sum += net

    # Update master totals
    master.total_deductions = total_deductions_sum
    master.total_distributed = total_distributed_sum

    # Create Reserve entry
    reserve_amount = Decimal(str(calc["reserve_amount"]))
    if reserve_amount > 0:
        last_reserve = db.query(ReserveAccount).order_by(
            ReserveAccount.id.desc()
        ).first()
        running = (last_reserve.running_balance if last_reserve else Decimal(0)) + reserve_amount

        reserve = ReserveAccount(
            period_id=period.id,
            distribution_id=master.id,
            amount=reserve_amount,
            reason="احتياطي طوارئ شهري",
            running_balance=running,
            created_at=now,
        )
        db.add(reserve)

    db.commit()
    db.refresh(master)

    log_activity(db=db, worker_id=current_user.id, action="approve", entity_type="profit_distribution", entity_id=master.id, new_value={"total_distributed": float(total_distributed_sum), "reserve": float(reserve_amount)})
    db.commit()

    return {
        "message": "Distribution approved successfully",
        "distribution_id": master.id,
        "total_distributed": float(total_distributed_sum),
        "total_deductions": float(total_deductions_sum),
        "reserve_added": float(reserve_amount),
    }


# ══════════════════════════════════════════════════════════
#  History & Reserve
# ══════════════════════════════════════════════════════════
@router.get("/history", response_model=List[ProfitDistributionMasterResponse])
def get_distribution_history(db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    return db.query(ProfitDistributionMaster).order_by(
        ProfitDistributionMaster.id.desc()
    ).all()


@router.get("/reserve", response_model=List[ReserveAccountResponse])
def get_reserve_history(db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    return db.query(ReserveAccount).order_by(ReserveAccount.id.desc()).all()


@router.get("/reserve/balance")
def get_reserve_balance(db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    last = db.query(ReserveAccount).order_by(ReserveAccount.id.desc()).first()
    return {
        "balance": float(last.running_balance) if last else 0,
        "last_updated": last.created_at if last else None,
    }
