"""Users & Tracking: worker, work_log, activity_log"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base, TimestampMixin
import enum


# ── Enums ──────────────────────────────────────────────
class WorkerRole(str, enum.Enum):
    admin = "admin"
    technician = "technician"
    sales = "sales"


# No ActivityAction Enum required — using String(50) to allow dynamic actions safely.


# ── Models ─────────────────────────────────────────────
class Worker(TimestampMixin, Base):
    __tablename__ = "worker"

    id = Column(Integer, primary_key=True)
    partner_id = Column(Integer, ForeignKey("partner.id"), nullable=True)
    name = Column(String(100), nullable=False)
    username = Column(String(50), unique=True, nullable=False)
    pin_code = Column(String(100), nullable=False)
    role = Column(Enum(WorkerRole), nullable=False, default=WorkerRole.technician)
    base_salary = Column(Numeric(10, 2), nullable=True, default=0)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    partner = relationship("Partner", back_populates="worker", foreign_keys=[partner_id])
    work_logs = relationship("WorkLog", back_populates="worker")


class WorkLog(Base):
    __tablename__ = "work_log"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    worker_id = Column(Integer, ForeignKey("worker.id"), nullable=False)
    task_type = Column(String(50), nullable=False)
    description = Column(Text, nullable=True)
    hours_spent = Column(Numeric(5, 2), nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    worker = relationship("Worker", back_populates="work_logs")
    order = relationship("WorkshopOrder", back_populates="work_logs")


class ActivityLog(Base):
    __tablename__ = "activity_log"

    id = Column(Integer, primary_key=True)
    worker_id = Column(Integer, ForeignKey("worker.id"), nullable=False)
    action = Column(String(50), nullable=False)
    entity_type = Column(String(50), nullable=False)
    entity_id = Column(Integer, nullable=True)
    old_value = Column(Text, nullable=True)  # JSON
    new_value = Column(Text, nullable=True)  # JSON
    created_at = Column(DateTime, nullable=False)

    # Relationships
    worker = relationship("Worker")
