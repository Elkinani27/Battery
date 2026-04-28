"""Warranty & After-sales: warranty_claim, customer_feedback, customer_contact_log"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


class WarrantyStatus(str, enum.Enum):
    open = "open"
    inspecting = "inspecting"
    approved = "approved"
    rejected = "rejected"
    resolved = "resolved"



class ContactDirection(str, enum.Enum):
    inbound = "inbound"
    outbound = "outbound"


# ── Models ─────────────────────────────────────────────
class WarrantyClaim(Base):
    __tablename__ = "warranty_claim"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customer.id"), nullable=False)
    handled_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    reported_issue = Column(Text, nullable=False)
    diagnosis = Column(Text, nullable=True)
    resolution = Column(Text, nullable=True)
    status = Column(Enum(WarrantyStatus), default=WarrantyStatus.open, nullable=False)
    is_covered = Column(Boolean, nullable=True)
    repair_cost = Column(Numeric(10, 2), default=0)
    new_order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=True)
    claimed_at = Column(DateTime, nullable=False)
    resolved_at = Column(DateTime, nullable=True)

    # Relationships
    order = relationship("WorkshopOrder", back_populates="warranty_claims", foreign_keys=[order_id])
    customer = relationship("Customer", back_populates="warranty_claims")
    handled_by_worker = relationship("Worker", foreign_keys=[handled_by])
    new_order = relationship("WorkshopOrder", foreign_keys=[new_order_id])


class CustomerFeedback(Base):
    __tablename__ = "customer_feedback"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customer.id"), nullable=False)
    rating = Column(Integer, nullable=False)  # 1 to 5
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False)

    # Relationships
    order = relationship("WorkshopOrder")
    customer = relationship("Customer", back_populates="feedbacks")


class CustomerContactLog(Base):
    __tablename__ = "customer_contact_log"

    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("customer.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=True)
    contact_method = Column(String(50), nullable=False)
    direction = Column(Enum(ContactDirection), nullable=False)
    summary = Column(Text, nullable=False)
    contacted_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    contacted_at = Column(DateTime, nullable=False)

    # Relationships
    customer = relationship("Customer", back_populates="contact_logs")
    order = relationship("WorkshopOrder")
    contacted_by_worker = relationship("Worker", foreign_keys=[contacted_by])
