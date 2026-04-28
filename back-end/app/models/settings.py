"""Settings & Presets: app_settings, repair_preset"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base


class AppSettings(Base):
    __tablename__ = "app_settings"

    id = Column(Integer, primary_key=True)
    key = Column(String(100), unique=True, nullable=False)
    value = Column(Text, nullable=True)
    description = Column(String(300), nullable=True)
    updated_by = Column(Integer, ForeignKey("worker.id"), nullable=True)
    updated_at = Column(DateTime, nullable=True)

    # Relationships
    updated_by_worker = relationship("Worker", foreign_keys=[updated_by])


class RepairPreset(Base):
    __tablename__ = "repair_preset"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    common_cause = Column(Text, nullable=True)
    typical_fix = Column(Text, nullable=True)
    estimated_cost = Column(Numeric(10, 2), nullable=True)
    estimated_hours = Column(Numeric(5, 2), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
