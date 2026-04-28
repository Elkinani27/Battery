"""Orders: workshop_order, repair_detail, order_cell_usage, order_material_usage, order_photo, order_note, invoice"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, Date, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base, TimestampMixin
import enum


# ── Enums ──────────────────────────────────────────────
class OrderStatus(str, enum.Enum):
    pending_deposit = "pending_deposit"
    in_progress = "in_progress"
    testing = "testing"
    completed = "completed"
    delivered = "delivered"
    warranty = "warranty"
    returned = "returned"
    cancelled = "cancelled"


class OrderPriority(str, enum.Enum):
    urgent = "urgent"
    normal = "normal"
    low = "low"


class PaymentStatus(str, enum.Enum):
    unpaid = "unpaid"
    partial = "partial"
    paid = "paid"


class PhotoType(str, enum.Enum):
    before = "before"
    during = "during"
    after = "after"
    test_result = "test_result"
    delivery = "delivery"


class InvoiceStatus(str, enum.Enum):
    draft = "draft"
    issued = "issued"
    paid = "paid"
    cancelled = "cancelled"


# ── Models ─────────────────────────────────────────────
class WorkshopOrder(TimestampMixin, Base):
    __tablename__ = "workshop_order"

    id = Column(Integer, primary_key=True)
    serial_number = Column(String(30), unique=True, nullable=True)  # BW-2025-0047
    customer_id = Column(Integer, ForeignKey("customer.id"), nullable=False)
    quotation_id = Column(Integer, ForeignKey("quotation.id"), nullable=True)
    template_id = Column(Integer, ForeignKey("pack_template.id"), nullable=True)
    assigned_to = Column(Integer, ForeignKey("worker.id"), nullable=False)
    created_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    order_type = Column(String(50), nullable=False)
    chemistry_used = Column(String(20), nullable=True)
    pack_config = Column(String(50), nullable=True)  # 13S4P / 16S1P
    series_count = Column(Integer, nullable=True)     # S — عدد التوالي
    parallel_count = Column(Integer, nullable=True)   # P — عدد التوازي
    total_cells = Column(Integer, nullable=True)      # S × P
    status = Column(Enum(OrderStatus), default=OrderStatus.pending_deposit, nullable=False)
    priority = Column(Enum(OrderPriority), default=OrderPriority.normal, nullable=False)
    due_date = Column(Date, nullable=True)
    estimated_completion = Column(Date, nullable=True)
    material_cost = Column(Numeric(12, 2), default=0)
    labor_cost = Column(Numeric(10, 2), default=0)
    total_cost = Column(Numeric(12, 2), default=0)
    selling_price = Column(Numeric(12, 2), default=0)
    discount_applied = Column(Numeric(10, 2), default=0)
    profit = Column(Numeric(12, 2), default=0)
    labor_hours = Column(Numeric(6, 2), default=0)
    warranty_months = Column(Integer, nullable=True)
    warranty_expiry = Column(Date, nullable=True)
    payment_status = Column(Enum(PaymentStatus), default=PaymentStatus.unpaid, nullable=False)
    delivery_method = Column(String(50), nullable=True)
    delivery_cost = Column(Numeric(10, 2), default=0)
    delivery_address = Column(String(300), nullable=True)
    delivery_notes = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    delivered_at = Column(DateTime, nullable=True)
    cancelled_at = Column(DateTime, nullable=True)

    # Relationships
    customer = relationship("Customer", back_populates="orders")
    quotation = relationship("Quotation", foreign_keys=[quotation_id])
    template = relationship("PackTemplate")
    assigned_worker = relationship("Worker", foreign_keys=[assigned_to])
    created_by_worker = relationship("Worker", foreign_keys=[created_by])
    repair_detail = relationship("RepairDetail", back_populates="order", uselist=False)
    cell_usages = relationship("OrderCellUsage", back_populates="order")
    material_usages = relationship("OrderMaterialUsage", back_populates="order")
    photos = relationship("OrderPhoto", back_populates="order")
    notes_list = relationship("OrderNote", back_populates="order")
    payments = relationship("Payment", back_populates="order")
    work_logs = relationship("WorkLog", back_populates="order")
    test_results = relationship("PackTestResult", back_populates="order")
    cell_test_batches = relationship("CellTestBatch", back_populates="order")
    warranty_claims = relationship("WarrantyClaim", back_populates="order", foreign_keys="WarrantyClaim.order_id")


class RepairDetail(Base):
    __tablename__ = "repair_detail"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), unique=True, nullable=False)
    preset_id = Column(Integer, ForeignKey("repair_preset.id"), nullable=True)
    diagnosed_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    original_pack_desc = Column(Text, nullable=True)
    fault_diagnosis = Column(Text, nullable=True)
    cells_replaced = Column(Integer, default=0)
    bms_replaced = Column(Boolean, default=False)
    repair_actions = Column(Text, nullable=True)

    # Relationships
    order = relationship("WorkshopOrder", back_populates="repair_detail")
    preset = relationship("RepairPreset")
    diagnosed_by_worker = relationship("Worker", foreign_keys=[diagnosed_by])


class OrderCellUsage(Base):
    """LEGACY: read-only.

    Cells were merged into the unified ``Material`` table (category=Cell).
    All new order consumption is recorded in :class:`OrderMaterialUsage`.
    This model is retained so historical orders' BOM / cost rollups can
    still be displayed; do NOT create new rows here.
    """

    __tablename__ = "order_cell_usage"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    cell_model_id = Column(Integer, ForeignKey("cell_model.id"), nullable=False)
    batch_id = Column(Integer, ForeignKey("cell_batch.id"), nullable=True)
    inv_txn_id = Column(Integer, ForeignKey("inventory_transaction.id"), nullable=True)
    quantity = Column(Integer, nullable=False)
    unit_cost = Column(Numeric(10, 2), nullable=False)
    total_cost = Column(Numeric(12, 2), nullable=False)

    # Relationships
    order = relationship("WorkshopOrder", back_populates="cell_usages")
    cell_model = relationship("CellModel")
    batch = relationship("CellBatch")
    inv_transaction = relationship("InventoryTransaction", foreign_keys=[inv_txn_id])


class OrderMaterialUsage(Base):
    __tablename__ = "order_material_usage"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    material_id = Column(Integer, ForeignKey("material.id"), nullable=False)
    inv_txn_id = Column(Integer, ForeignKey("inventory_transaction.id"), nullable=True)
    quantity = Column(Numeric(10, 2), nullable=False)
    unit_cost = Column(Numeric(10, 2), nullable=False)
    total_cost = Column(Numeric(12, 2), nullable=False)

    # Relationships
    order = relationship("WorkshopOrder", back_populates="material_usages")
    material = relationship("Material")
    inv_transaction = relationship("InventoryTransaction", foreign_keys=[inv_txn_id])


class OrderPhoto(TimestampMixin, Base):
    __tablename__ = "order_photo"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    photo_path = Column(String(500), nullable=False)
    photo_type = Column(Enum(PhotoType), nullable=False)
    caption = Column(String(200), nullable=True)
    uploaded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)

    # Relationships
    order = relationship("WorkshopOrder", back_populates="photos")
    uploaded_by_worker = relationship("Worker", foreign_keys=[uploaded_by])


class OrderNote(TimestampMixin, Base):
    __tablename__ = "order_note"

    id = Column(Integer, primary_key=True)
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    worker_id = Column(Integer, ForeignKey("worker.id"), nullable=False)
    note = Column(Text, nullable=False)
    is_urgent = Column(Boolean, default=False, nullable=False)

    # Relationships
    order = relationship("WorkshopOrder", back_populates="notes_list")
    worker = relationship("Worker")


class Invoice(Base):
    __tablename__ = "invoice"

    id = Column(Integer, primary_key=True)
    invoice_number = Column(String(30), unique=True, nullable=False)  # INV-2025-001
    order_id = Column(Integer, ForeignKey("workshop_order.id"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customer.id"), nullable=False)
    issued_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    subtotal = Column(Numeric(12, 2), nullable=False)
    discount = Column(Numeric(10, 2), default=0)
    tax_amount = Column(Numeric(10, 2), default=0)
    total = Column(Numeric(12, 2), nullable=False)
    status = Column(Enum(InvoiceStatus), default=InvoiceStatus.draft, nullable=False)
    issued_at = Column(Date, nullable=True)
    due_date = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    order = relationship("WorkshopOrder")
    customer = relationship("Customer")
    issued_by_worker = relationship("Worker", foreign_keys=[issued_by])
