"""Supply Chain: supplier, supplier_cell, supplier_material, cell_batch, supplier_ledger"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, Date, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


# ── Enums ──────────────────────────────────────────────
class LedgerDirection(str, enum.Enum):
    debit = "debit"
    credit = "credit"


# ── Models ─────────────────────────────────────────────
class Supplier(Base):
    __tablename__ = "supplier"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    phone = Column(String(20), nullable=True)
    location = Column(String(200), nullable=True)
    type = Column(String(50), nullable=True)
    notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    supplier_cells = relationship("SupplierCell", back_populates="supplier")
    supplier_materials = relationship("SupplierMaterial", back_populates="supplier")
    batches = relationship("CellBatch", back_populates="supplier")
    ledger_entries = relationship("SupplierLedger", back_populates="supplier")


class SupplierCell(Base):
    __tablename__ = "supplier_cell"

    id = Column(Integer, primary_key=True)
    supplier_id = Column(Integer, ForeignKey("supplier.id"), nullable=False)
    cell_model_id = Column(Integer, ForeignKey("cell_model.id"), nullable=False)
    price = Column(Numeric(10, 2), nullable=False)
    min_order_qty = Column(Integer, nullable=True)
    lead_time = Column(String(50), nullable=True)

    # Relationships
    supplier = relationship("Supplier", back_populates="supplier_cells")
    cell_model = relationship("CellModel", back_populates="supplier_cells")


class SupplierMaterial(Base):
    __tablename__ = "supplier_material"

    id = Column(Integer, primary_key=True)
    supplier_id = Column(Integer, ForeignKey("supplier.id"), nullable=False)
    material_id = Column(Integer, ForeignKey("material.id"), nullable=False)
    price = Column(Numeric(10, 2), nullable=False)
    min_order_qty = Column(Integer, nullable=True)

    # Relationships
    supplier = relationship("Supplier", back_populates="supplier_materials")
    material = relationship("Material", back_populates="supplier_materials")


class CellBatch(Base):
    __tablename__ = "cell_batch"

    id = Column(Integer, primary_key=True)
    supplier_id = Column(Integer, ForeignKey("supplier.id"), nullable=False)
    cell_model_id = Column(Integer, ForeignKey("cell_model.id"), nullable=False)
    purchased_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    qty_purchased = Column(Integer, nullable=False)
    unit_cost = Column(Numeric(10, 2), nullable=False)
    total_cost = Column(Numeric(12, 2), nullable=False)
    qty_remaining = Column(Integer, nullable=True)  # FIFO: remaining cells in batch
    qty_passed = Column(Integer, nullable=True)
    qty_rejected = Column(Integer, nullable=True)
    purchase_date = Column(Date, nullable=False)
    notes = Column(Text, nullable=True)

    # Relationships
    supplier = relationship("Supplier", back_populates="batches")
    cell_model = relationship("CellModel", back_populates="batches")
    purchased_by_worker = relationship("Worker", foreign_keys=[purchased_by])


class SupplierLedger(Base):
    __tablename__ = "supplier_ledger"

    id = Column(Integer, primary_key=True)
    supplier_id = Column(Integer, ForeignKey("supplier.id"), nullable=False)
    direction = Column(Enum(LedgerDirection), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=True)
    ref_type = Column(String(50), nullable=True)  # batch_purchase / material_purchase / payment / return
    ref_id = Column(Integer, nullable=True)
    balance_after = Column(Numeric(12, 2), nullable=False)
    notes = Column(Text, nullable=True)
    txn_date = Column(Date, nullable=False)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)

    # Relationships
    supplier = relationship("Supplier", back_populates="ledger_entries")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])
