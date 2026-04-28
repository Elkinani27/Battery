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

router = APIRouter()

def generate_invoice_number(db: Session) -> str:
    today = date.today()
    prefix = f"INV-{today.year}{today.month:02d}"
    count = db.query(SaleInvoice).filter(SaleInvoice.invoice_number.like(f"{prefix}%")).count()
    return f"{prefix}-{count+1:03d}"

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
    db.commit()
    db.refresh(new_inv)
    
    # If initial payment > 0, record the payment
    if invoice_in.amount_paid_initially > 0:
        # Create cash transaction
        txn = CashTransaction(
            direction="in",
            category="sale",
            amount=invoice_in.amount_paid_initially,
            method=invoice_in.initial_payment_method,
            ref_type="invoice",
            ref_id=new_inv.id,
            description=f"Initial payment for invoice {new_inv.invoice_number}",
            txn_date=invoice_in.invoice_date,
            recorded_by=current_user.id
        )
        db.add(txn)
        db.commit()
        db.refresh(txn)
        
        # Create invoice payment record
        inv_payment = InvoicePayment(
            invoice_id=new_inv.id,
            cash_txn_id=txn.id,
            amount=invoice_in.amount_paid_initially,
            method=invoice_in.initial_payment_method,
            payment_date=invoice_in.invoice_date,
            recorded_by=current_user.id
        )
        db.add(inv_payment)
        db.commit()

    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="invoice", entity_id=new_inv.id, new_value={"invoice_number": new_inv.invoice_number, "total_amount": float(new_inv.total_amount)})
    db.commit()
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

    # Record Cash Transaction
    txn = CashTransaction(
        direction="in",
        category="invoice_payment",
        amount=payment_in.amount,
        method=payment_in.method,
        ref_type="invoice",
        ref_id=inv.id,
        description=f"Payment for invoice {inv.invoice_number}",
        txn_date=payment_in.payment_date,
        recorded_by=current_user.id
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)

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
        
    db.commit()
    db.refresh(inv_payment)
    log_activity(db=db, worker_id=current_user.id, action="payment", entity_type="invoice", entity_id=inv.id, new_value={"amount": float(payment_in.amount), "new_status": inv.status.value})
    db.commit()
    return inv_payment
