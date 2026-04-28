"""QA & Testing: cell_test_batch, pack_test_result, scrap_log"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, DateTime,
    ForeignKey, CheckConstraint,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


class TestGrade(str, enum.Enum):
    A = "A"
    B = "B"
    C = "C"
    Reject = "Reject"


class TestResult(str, enum.Enum):
    pass_ = "pass"
    fail = "fail"
    conditional = "conditional"


# ── Models ─────────────────────────────────────────────
class CellTestBatch(Base):
    __tablename__ = "cell_test_batch"

    id = Column(Integer, primary_key=True)
    cell_model_id = Column(Integer, ForeignKey("cell_model.id"), nullable=False)
    batch_id = Column(Integer, ForeignKey("cell_batch.id"), nullable=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=True)
    tested_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    total_tested = Column(Integer, nullable=False)
    avg_capacity_mah = Column(Numeric(8, 2), nullable=True)
    avg_ir = Column(Numeric(8, 4), nullable=True)  # Internal resistance
    min_capacity = Column(Numeric(8, 2), nullable=True)
    max_capacity = Column(Numeric(8, 2), nullable=True)
    grade = Column(Enum(TestGrade), nullable=True)
    notes = Column(Text, nullable=True)
    tested_at = Column(DateTime, nullable=False)

    # Relationships
    cell_model = relationship("CellModel")
    batch = relationship("CellBatch")
    order = relationship("WorkshopOrder", back_populates="cell_test_batches")
    tested_by_worker = relationship("Worker", foreign_keys=[tested_by])


class PackTestResult(Base):
    __tablename__ = "pack_test_result"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    tested_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    measured_voltage = Column(Numeric(6, 2), nullable=True)
    measured_capacity_ah = Column(Numeric(8, 2), nullable=True)
    max_temp = Column(Numeric(5, 1), nullable=True)
    bms_ok = Column(Boolean, nullable=True)
    balance_ok = Column(Boolean, nullable=True)
    charge_ok = Column(Boolean, nullable=True)
    discharge_ok = Column(Boolean, nullable=True)
    result = Column(Enum(TestResult), nullable=False)
    notes = Column(Text, nullable=True)
    tested_at = Column(DateTime, nullable=False)

    # Relationships
    order = relationship("WorkshopOrder", back_populates="test_results")
    tested_by_worker = relationship("Worker", foreign_keys=[tested_by])


class ScrapLog(Base):
    __tablename__ = "scrap_log"

    id = Column(Integer, primary_key=True)
    cell_model_id = Column(Integer, ForeignKey("cell_model.id"), nullable=True)
    material_id = Column(Integer, ForeignKey("material.id"), nullable=True)
    batch_id = Column(Integer, ForeignKey("cell_batch.id"), nullable=True)
    logged_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    quantity = Column(Numeric(10, 2), nullable=False)
    reason = Column(String(50), nullable=False)
    loss_value = Column(Numeric(10, 2), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False)

    __table_args__ = (
        CheckConstraint(
            "(cell_model_id IS NOT NULL AND material_id IS NULL) "
            "OR (material_id IS NOT NULL AND cell_model_id IS NULL)",
            name="chk_scrap_item",
        ),
    )

    # Relationships
    cell_model = relationship("CellModel")
    material = relationship("Material")
    batch = relationship("CellBatch")
    logged_by_worker = relationship("Worker", foreign_keys=[logged_by])
