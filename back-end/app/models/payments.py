"""Payments: payment"""

from sqlalchemy import (
    Column, Integer, String, Text, Numeric, Enum, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


class PaymentType(str, enum.Enum):
    deposit = "deposit"
    partial = "partial"
    final = "final"
    refund = "refund"


class Payment(Base):
    __tablename__ = "payment"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=False)
    received_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    method = Column(String(50), nullable=False)
    type = Column(Enum(PaymentType), nullable=False)
    notes = Column(Text, nullable=True)
    paid_at = Column(DateTime, nullable=False)

    # Relationships
    order = relationship("WorkshopOrder", back_populates="payments")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    received_by_worker = relationship("Worker", foreign_keys=[received_by])
