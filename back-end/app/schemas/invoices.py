from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import date, datetime
from decimal import Decimal
from app.models.invoices import InvoicePaymentType, SaleInvoiceStatus

# ── InvoicePayment ────────────────────────────────────────
class InvoicePaymentBase(BaseModel):
    amount: Decimal
    method: str = "cash"
    payment_date: date
    notes: Optional[str] = None

class InvoicePaymentCreate(InvoicePaymentBase):
    pass

class InvoicePaymentResponse(InvoicePaymentBase):
    id: int
    invoice_id: int
    cash_txn_id: int
    recorded_by: int
    model_config = ConfigDict(from_attributes=True)


# ── SaleInvoice ───────────────────────────────────────────
class SaleInvoiceBase(BaseModel):
    order_id: int
    customer_id: Optional[int] = None
    total_amount: Decimal
    payment_type: InvoicePaymentType
    invoice_date: date
    due_date: Optional[date] = None
    notes: Optional[str] = None

class SaleInvoiceCreate(SaleInvoiceBase):
    amount_paid_initially: Decimal = Decimal("0.0")
    initial_payment_method: str = "cash"

class SaleInvoiceResponse(SaleInvoiceBase):
    id: int
    invoice_number: str
    amount_paid: Decimal
    amount_remaining: Decimal
    status: SaleInvoiceStatus
    created_by: int
    created_at: datetime
    payments: List[InvoicePaymentResponse] = []
    model_config = ConfigDict(from_attributes=True)
