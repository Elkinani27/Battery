"""Operations: equipment_log, inventory_transaction"""

from sqlalchemy import (
    Column, Integer, String, Text, Numeric, Enum, Date, DateTime,
    ForeignKey, CheckConstraint,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


class EquipmentLogType(str, enum.Enum):
    maintenance = "maintenance"
    repair = "repair"
    calibration = "calibration"
    replacement = "replacement"


class InventoryTxnType(str, enum.Enum):
    stock_in = "stock_in"
    stock_out = "stock_out"
    adjustment = "adjustment"
    return_ = "return"
    purchase = "purchase"
    opening_balance = "opening_balance"
    customer_return = "customer_return"
    consume = "consume"


class EquipmentLog(Base):
    __tablename__ = "equipment_log"

    id = Column(Integer, primary_key=True)
    equipment_name = Column(String(200), nullable=False)
    log_type = Column(Enum(EquipmentLogType), nullable=False)
    description = Column(Text, nullable=True)
    cost = Column(Numeric(10, 2), nullable=True)
    done_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    log_date = Column(Date, nullable=False)
    next_due = Column(Date, nullable=True)

    # Relationships
    done_by_worker = relationship("Worker", foreign_keys=[done_by])


class InventoryTransaction(Base):
    """Stock movement (purchase / consume / adjustment / return).

    ``cell_model_id`` is LEGACY and only present on rows created before cells
    were merged into the unified ``Material`` table (category=Cell). All new
    transactions populate ``material_id`` only; the CHECK constraint enforces
    that exactly one of the two IDs is set so historical and new rows can
    coexist.
    """

    __tablename__ = "inventory_transaction"

    id = Column(Integer, primary_key=True)
    cell_model_id = Column(Integer, ForeignKey("cell_model.id"), nullable=True)  # legacy
    material_id = Column(Integer, ForeignKey("material.id"), nullable=True)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    txn_type = Column(Enum(InventoryTxnType), nullable=False)
    quantity = Column(Numeric(10, 2), nullable=False)
    unit_cost = Column(Numeric(10, 2), nullable=True)
    total_cost = Column(Numeric(12, 2), nullable=True)
    ref_type = Column(String(50), nullable=True)  # purchase / order / scrap / adjustment / return
    ref_id = Column(Integer, nullable=True)
    invoice_number = Column(String(50), nullable=True)
    supplier_id = Column(Integer, ForeignKey("supplier.id"), nullable=True)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False)

    __table_args__ = (
        CheckConstraint(
            "(cell_model_id IS NOT NULL AND material_id IS NULL) "
            "OR (material_id IS NOT NULL AND cell_model_id IS NULL)",
            name="chk_inv_item",
        ),
    )

    # Relationships
    cell_model = relationship("CellModel")
    material = relationship("Material")
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])
    supplier = relationship("Supplier")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])


class InventoryBatch(Base):
    """Each purchase/stock-in creates a batch. FIFO consumes oldest first.

    ``cell_model_id`` is LEGACY (see :class:`InventoryTransaction`); new
    batches are created with ``material_id`` only.
    """
    __tablename__ = "inventory_batch"

    id = Column(Integer, primary_key=True)
    cell_model_id = Column(Integer, ForeignKey("cell_model.id"), nullable=True)  # legacy
    material_id = Column(Integer, ForeignKey("material.id"), nullable=True)
    purchase_txn_id = Column(Integer, ForeignKey("inventory_transaction.id"), nullable=True)
    purchased_qty = Column(Numeric(10, 2), nullable=False)
    remaining_qty = Column(Numeric(10, 2), nullable=False)
    unit_cost = Column(Numeric(10, 2), nullable=False, default=0)
    purchased_at = Column(DateTime, nullable=False)

    __table_args__ = (
        CheckConstraint(
            "(cell_model_id IS NOT NULL AND material_id IS NULL) "
            "OR (material_id IS NOT NULL AND cell_model_id IS NULL)",
            name="chk_batch_item",
        ),
    )

    # Relationships
    cell_model = relationship("CellModel")
    material = relationship("Material")
    purchase_txn = relationship("InventoryTransaction")


class BatchConsumption(Base):
    """Records which batches were consumed in a FIFO withdrawal."""
    __tablename__ = "batch_consumption"

    id = Column(Integer, primary_key=True)
    batch_id = Column(Integer, ForeignKey("inventory_batch.id"), nullable=False)
    txn_id = Column(Integer, ForeignKey("inventory_transaction.id"), nullable=False)
    quantity = Column(Numeric(10, 2), nullable=False)
    unit_cost = Column(Numeric(10, 2), nullable=False)
    cogs = Column(Numeric(12, 2), nullable=False)  # quantity * unit_cost

    # Relationships
    batch = relationship("InventoryBatch")
    transaction = relationship("InventoryTransaction")

