"""Tasks: task (Kanban board)"""

from sqlalchemy import (
    Column, Integer, String, Text, Enum, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base, TimestampMixin
import enum


# ── Enums ──────────────────────────────────────────────
class TaskStatus(str, enum.Enum):
    todo = "todo"
    in_progress = "in_progress"
    done = "done"


class TaskPriority(str, enum.Enum):
    high = "high"
    medium = "medium"
    low = "low"


# ── Models ─────────────────────────────────────────────
class Task(TimestampMixin, Base):
    __tablename__ = "task"

    id = Column(Integer, primary_key=True)
    title = Column(String(300), nullable=False)
    description = Column(Text, nullable=True)
    assigned_to = Column(Integer, ForeignKey("worker.id"), nullable=True)
    created_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=True)
    status = Column(Enum(TaskStatus), default=TaskStatus.todo, nullable=False)
    priority = Column(Enum(TaskPriority), default=TaskPriority.medium, nullable=False)
    completed_at = Column(DateTime, nullable=True)

    # Relationships
    assigned_worker = relationship("Worker", foreign_keys=[assigned_to])
    created_by_worker = relationship("Worker", foreign_keys=[created_by])
    order = relationship("WorkshopOrder")
