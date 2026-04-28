"""Sales Invoices: sale_invoice, invoice_payment"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, Date, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


# ── Enums ──────────────────────────────────────────────
class InvoicePaymentType(str, enum.Enum):
    cash = "cash"       # نقدي — يُدفع فوراً
    credit = "credit"   # آجل — يُدفع على دفعات


class SaleInvoiceStatus(str, enum.Enum):
    unpaid = "unpaid"
    partial = "partial"   # دُفع جزء
    paid = "paid"          # مدفوع بالكامل
    cancelled = "cancelled"


# ── Models ─────────────────────────────────────────────
class SaleInvoice(Base):
    """فاتورة بيع — نقدي أو آجل."""
    __tablename__ = "sale_invoice"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customer.id"), nullable=True)
    invoice_number = Column(String(50), unique=True, nullable=False)     # رقم الفاتورة التسلسلي
    total_amount = Column(Numeric(12, 2), nullable=False)                 # المبلغ الإجمالي
    payment_type = Column(Enum(InvoicePaymentType), nullable=False)       # نقدي / آجل
    amount_paid = Column(Numeric(12, 2), default=0, nullable=False)       # المدفوع حتى الآن
    amount_remaining = Column(Numeric(12, 2), nullable=False)             # المتبقي
    status = Column(Enum(SaleInvoiceStatus), default=SaleInvoiceStatus.unpaid, nullable=False)
    invoice_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=True)                                # تاريخ الاستحقاق (للآجل)
    notes = Column(Text, nullable=True)
    created_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    created_at = Column(DateTime, nullable=False)

    # Relationships
    order = relationship("WorkshopOrder")
    customer = relationship("Customer")
    payments = relationship("InvoicePayment", back_populates="invoice")
    created_by_worker = relationship("Worker", foreign_keys=[created_by])


class InvoicePayment(Base):
    """دفعة على فاتورة — تتبع التحصيلات."""
    __tablename__ = "invoice_payment"

    id = Column(Integer, primary_key=True)
    invoice_id = Column(Integer, ForeignKey("sale_invoice.id"), nullable=False)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    method = Column(String(50), nullable=False, default="cash")   # cash, vodafone_cash, etc.
    payment_date = Column(Date, nullable=False)
    notes = Column(Text, nullable=True)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)

    # Relationships
    invoice = relationship("SaleInvoice", back_populates="payments")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])
