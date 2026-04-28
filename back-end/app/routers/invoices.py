from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, date
from decimal import Decimal

from app.core.database import get_db
from app.models.invoices import SaleInvoice, InvoicePayment, SaleInvoiceStatus, InvoicePaymentType
from app.models.finance import CashTransaction, TxnMethod
from app.schemas.invoices import SaleInvoiceCreate, SaleInvoiceResponse, InvoicePaymentCreate, InvoicePaymentResponse
from app.core.security import get_current_user, require_role
from app.models.users import Worker, WorkerRole
from app.utils.activity import log_activity
from app.utils.financial_utils import get_or_create_current_period
from sqlalchemy import text as sa_text

router = APIRouter()

def generate_invoice_number(db: Session) -> str:
    """Generate next invoice serial atomically.

    Uses a Postgres advisory lock keyed by year+month so concurrent calls
    on the same month cannot produce duplicate ``INV-YYYYMM-NNN`` values.
    The lock is released automatically at transaction end.
    """
    today = date.today()
    prefix = f"INV-{today.year}{today.month:02d}"
    lock_key = today.year * 100 + today.month
    try:
        db.execute(sa_text("SELECT pg_advisory_xact_lock(:k)").bindparams(k=lock_key))
    except Exception:
        # Non-Postgres dialects: skip lock; rely on unique index instead.
        pass
    last = (
        db.query(SaleInvoice)
        .filter(SaleInvoice.invoice_number.like(f"{prefix}%"))
        .order_by(SaleInvoice.id.desc())
        .first()
    )
    next_num = 1
    if last and last.invoice_number:
        try:
            next_num = int(last.invoice_number.split("-")[-1]) + 1
        except (ValueError, IndexError):
            next_num = (
                db.query(SaleInvoice)
                .filter(SaleInvoice.invoice_number.like(f"{prefix}%"))
                .count()
                + 1
            )
    return f"{prefix}-{next_num:03d}"

@router.post("/", response_model=SaleInvoiceResponse, status_code=status.HTTP_201_CREATED)
def create_sale_invoice(invoice_in: SaleInvoiceCreate, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin, WorkerRole.sales)):
    """Create a new sales invoice. If there's an initial payment, create the payment immediately."""

    amount_remaining = invoice_in.total_amount - invoice_in.amount_paid_initially
    if amount_remaining < 0:
        raise HTTPException(status_code=400, detail="Initial payment exceeds total amount")

    status_val = SaleInvoiceStatus.unpaid
    if invoice_in.amount_paid_initially > 0:
        if amount_remaining == 0:
            status_val = SaleInvoiceStatus.paid
        else:
            status_val = SaleInvoiceStatus.partial

    invoice_number = generate_invoice_number(db)

    new_inv = SaleInvoice(
        order_id=invoice_in.order_id,
        customer_id=invoice_in.customer_id,
        invoice_number=invoice_number,
        total_amount=invoice_in.total_amount,
        payment_type=invoice_in.payment_type,
        amount_paid=invoice_in.amount_paid_initially,
        amount_remaining=amount_remaining,
        status=status_val,
        invoice_date=invoice_in.invoice_date,
        due_date=invoice_in.due_date,
        notes=invoice_in.notes,
        created_by=current_user.id,
        created_at=datetime.utcnow()
    )
    db.add(new_inv)
    db.flush()

    # If initial payment > 0, record the payment
    if invoice_in.amount_paid_initially > 0:
        period = get_or_create_current_period(db)
        txn = CashTransaction(
            period_id=period.id,
            direction="in",
            category="sale",
            amount=invoice_in.amount_paid_initially,
            method=invoice_in.initial_payment_method,
            ref_type="invoice",
            ref_id=new_inv.id,
            description=f"Initial payment for invoice {new_inv.invoice_number}",
            txn_date=invoice_in.invoice_date,
            recorded_by=current_user.id,
            created_at=datetime.utcnow(),
        )
        db.add(txn)
        db.flush()

        inv_payment = InvoicePayment(
            invoice_id=new_inv.id,
            cash_txn_id=txn.id,
            amount=invoice_in.amount_paid_initially,
            method=invoice_in.initial_payment_method,
            payment_date=invoice_in.invoice_date,
            recorded_by=current_user.id
        )
        db.add(inv_payment)
        db.flush()

    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="invoice", entity_id=new_inv.id, new_value={"invoice_number": new_inv.invoice_number, "total_amount": float(new_inv.total_amount)})
    db.commit()
    db.refresh(new_inv)
    return new_inv

@router.get("/", response_model=List[SaleInvoiceResponse])
def get_invoices(status: str = None, order_id: int = None, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    q = db.query(SaleInvoice)
    if status is not None:
        q = q.filter(SaleInvoice.status == status)
    if order_id is not None:
        q = q.filter(SaleInvoice.order_id == order_id)
    return q.all()

@router.get("/{invoice_id}", response_model=SaleInvoiceResponse)
def get_invoice(invoice_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    inv = db.query(SaleInvoice).filter(SaleInvoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return inv

@router.post("/{invoice_id}/payments", response_model=InvoicePaymentResponse)
def add_invoice_payment(invoice_id: int, payment_in: InvoicePaymentCreate, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin, WorkerRole.sales)):
    """Record a payment towards an existing invoice."""
    inv = db.query(SaleInvoice).filter(SaleInvoice.id == invoice_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")

    if inv.status == SaleInvoiceStatus.paid or inv.amount_remaining == 0:
        raise HTTPException(status_code=400, detail="Invoice is already fully paid")
        
    if payment_in.amount > inv.amount_remaining:
        raise HTTPException(status_code=400, detail="Payment exceeds remaining amount")

    period = get_or_create_current_period(db)

    # Record Cash Transaction
    txn = CashTransaction(
        period_id=period.id,
        direction="in",
        category="invoice_payment",
        amount=payment_in.amount,
        method=payment_in.method,
        ref_type="invoice",
        ref_id=inv.id,
        description=f"Payment for invoice {inv.invoice_number}",
        txn_date=payment_in.payment_date,
        recorded_by=current_user.id,
        created_at=datetime.utcnow(),
    )
    db.add(txn)
    db.flush()

    # Record Invoice Payment
    inv_payment = InvoicePayment(
        invoice_id=inv.id,
        cash_txn_id=txn.id,
        amount=payment_in.amount,
        method=payment_in.method,
        payment_date=payment_in.payment_date,
        notes=payment_in.notes,
        recorded_by=current_user.id
    )
    db.add(inv_payment)

    # Update Invoice Balance
    inv.amount_paid += payment_in.amount
    inv.amount_remaining -= payment_in.amount

    if inv.amount_remaining == 0:
        inv.status = SaleInvoiceStatus.paid
    else:
        inv.status = SaleInvoiceStatus.partial

    log_activity(db=db, worker_id=current_user.id, action="payment", entity_type="invoice", entity_id=inv.id, new_value={"amount": float(payment_in.amount), "new_status": inv.status.value})
    db.commit()
    db.refresh(inv_payment)
    return inv_payment
