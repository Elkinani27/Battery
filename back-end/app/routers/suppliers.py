"""Suppliers Router: CRUD + Ledger + Payment."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from decimal import Decimal

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.models.users import Worker, WorkerRole
from app.models.supply_chain import Supplier, SupplierLedger
from app.schemas.suppliers import (
    SupplierCreate, SupplierUpdate, SupplierResponse, SupplierWithBalance,
    SupplierLedgerResponse, SupplierPaymentRequest,
)
from app.utils.financial_utils import (
    record_cash_out, record_supplier_credit, get_supplier_balance,
)
from app.utils.activity import log_activity

router = APIRouter()


# ══════════════════════════════════════════════════════════
#  Supplier CRUD
# ══════════════════════════════════════════════════════════
@router.get("/", response_model=List[SupplierWithBalance])
def list_suppliers(
    active_only: bool = True,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    """List all suppliers with their current balance."""
    q = db.query(Supplier)
    if active_only:
        q = q.filter(Supplier.is_active == True)
    suppliers = q.order_by(Supplier.name).all()

    results = []
    for s in suppliers:
        balance = get_supplier_balance(db, s.id)
        results.append(SupplierWithBalance(
            id=s.id,
            name=s.name,
            phone=s.phone,
            location=s.location,
            type=s.type,
            notes=s.notes,
            is_active=s.is_active,
            balance=balance,
        ))
    return results


@router.post("/", response_model=SupplierResponse, status_code=201)
def create_supplier(
    data: SupplierCreate,
    db: Session = Depends(get_db),
    current_user = require_role(WorkerRole.admin),
):
    supplier = Supplier(**data.model_dump())
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="supplier", entity_id=supplier.id, new_value={"name": supplier.name})
    db.commit()
    return supplier


@router.get("/{supplier_id}", response_model=SupplierWithBalance)
def get_supplier(supplier_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="المورد غير موجود")
    balance = get_supplier_balance(db, supplier_id)
    return SupplierWithBalance(
        id=supplier.id,
        name=supplier.name,
        phone=supplier.phone,
        location=supplier.location,
        type=supplier.type,
        notes=supplier.notes,
        is_active=supplier.is_active,
        balance=balance,
    )


@router.put("/{supplier_id}", response_model=SupplierResponse)
def update_supplier(
    supplier_id: int,
    data: SupplierUpdate,
    db: Session = Depends(get_db),
    current_user = require_role(WorkerRole.admin),
):
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="المورد غير موجود")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(supplier, k, v)
    db.commit()
    db.refresh(supplier)
    log_activity(db=db, worker_id=current_user.id, action="update", entity_type="supplier", entity_id=supplier.id, new_value=data.model_dump(exclude_unset=True))
    db.commit()
    return supplier


# ══════════════════════════════════════════════════════════
#  Supplier Ledger — كشف حساب المورد
# ══════════════════════════════════════════════════════════
@router.get("/{supplier_id}/ledger", response_model=List[SupplierLedgerResponse])
def get_supplier_ledger(
    supplier_id: int,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    """Get the full ledger (statement of account) for a supplier."""
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="المورد غير موجود")
    return (
        db.query(SupplierLedger)
        .filter(SupplierLedger.supplier_id == supplier_id)
        .order_by(SupplierLedger.txn_date.desc(), SupplierLedger.id.desc())
        .offset(skip).limit(limit).all()
    )


@router.get("/{supplier_id}/balance")
def get_balance(supplier_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    """Get the current balance owed to a supplier."""
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="المورد غير موجود")
    balance = get_supplier_balance(db, supplier_id)
    return {
        "supplier_id": supplier_id,
        "supplier_name": supplier.name,
        "balance": balance,
        "status": "مدين" if balance > 0 else ("مسدد" if balance == 0 else "دائن"),
    }


# ══════════════════════════════════════════════════════════
#  Supplier Payment — تسديد مورد
# ══════════════════════════════════════════════════════════
@router.post("/{supplier_id}/payment", status_code=201)
def pay_supplier(
    supplier_id: int,
    data: SupplierPaymentRequest,
    db: Session = Depends(get_db),
    current_user: Worker = require_role(WorkerRole.admin),
):
    """
    Pay a supplier to reduce debt.
    Creates: CashTransaction OUT + SupplierLedger CREDIT.
    """
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=404, detail="المورد غير موجود")

    amount = Decimal(str(data.amount))
    if amount <= 0:
        raise HTTPException(status_code=400, detail="المبلغ يجب أن يكون أكبر من صفر")

    current_balance = get_supplier_balance(db, supplier_id)
    if amount > current_balance and current_balance > 0:
        raise HTTPException(
            status_code=400,
            detail=f"المبلغ ({amount}) أكبر من رصيد المديونية ({current_balance})"
        )

    # Record cash going OUT from the drawer
    cash_txn = record_cash_out(
        db=db,
        amount=amount,
        method=data.method,
        category="supplier_payment",
        recorded_by=current_user.id,
        ref_type="supplier",
        ref_id=supplier_id,
        description=f"سداد مورد: {supplier.name} — {amount} ج",
    )

    # Credit the supplier ledger (reduce debt)
    ledger_entry = record_supplier_credit(
        db=db,
        supplier_id=supplier_id,
        amount=amount,
        recorded_by=current_user.id,
        cash_txn_id=cash_txn.id,
        ref_type="payment",
        notes=data.notes or f"سداد {amount} ج",
    )

    db.commit()

    new_balance = get_supplier_balance(db, supplier_id)
    log_activity(db=db, worker_id=current_user.id, action="payment", entity_type="supplier", entity_id=supplier_id, new_value={"amount": float(amount), "previous_balance": float(current_balance), "new_balance": float(new_balance)})
    db.commit()
    return {
        "status": "success",
        "supplier_id": supplier_id,
        "supplier_name": supplier.name,
        "amount_paid": float(amount),
        "previous_balance": float(current_balance),
        "new_balance": float(new_balance),
    }
