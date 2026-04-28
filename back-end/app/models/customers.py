"""Customers & Quotations: customer, quotation"""

from sqlalchemy import (
    Column, Integer, String, Text, Numeric, Enum, Date, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base, TimestampMixin
import enum


# ── Enums ──────────────────────────────────────────────
class QuotationStatus(str, enum.Enum):
    draft = "draft"
    sent = "sent"
    accepted = "accepted"
    rejected = "rejected"
    expired = "expired"


# ── Models ─────────────────────────────────────────────
class Customer(TimestampMixin, Base):
    __tablename__ = "customer"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    phone = Column(String(20), nullable=True)
    type = Column(String(50), default="individual", nullable=False)
    address = Column(String(300), nullable=True)
    source = Column(String(50), nullable=True)
    referred_by = Column(String(200), nullable=True)
    tier = Column(String(50), default="standard", nullable=False)
    discount_pct = Column(Numeric(5, 2), default=0, nullable=False)
    pricing_notes = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    orders = relationship("WorkshopOrder", back_populates="customer")
    quotations = relationship("Quotation", back_populates="customer")
    warranty_claims = relationship("WarrantyClaim", back_populates="customer")
    feedbacks = relationship("CustomerFeedback", back_populates="customer")
    contact_logs = relationship("CustomerContactLog", back_populates="customer")


class Quotation(TimestampMixin, Base):
    __tablename__ = "quotation"

    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("customer.id"), nullable=False)
    template_id = Column(Integer, ForeignKey("pack_template.id"), nullable=True)
    created_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    chemistry = Column(String(20), nullable=True)  # NMC / LiFePO4 / LiPo
    pack_config = Column(String(50), nullable=True)
    description = Column(Text, nullable=True)
    estimated_cost = Column(Numeric(10, 2), nullable=True)
    quoted_price = Column(Numeric(10, 2), nullable=True)
    status = Column(Enum(QuotationStatus), default=QuotationStatus.draft, nullable=False)
    valid_until = Column(Date, nullable=True)

    # Relationships
    customer = relationship("Customer", back_populates="quotations")
    template = relationship("PackTemplate")
    created_by_worker = relationship("Worker", foreign_keys=[created_by])
