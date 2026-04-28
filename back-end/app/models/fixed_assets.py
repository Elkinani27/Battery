"""Fixed Assets: fixed_asset, depreciation_entry"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, Date, DateTime,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


# ── Enums ──────────────────────────────────────────────
class DepreciationMethod(str, enum.Enum):
    straight_line = "straight_line"          # القسط الثابت
    declining_balance = "declining_balance"   # الرصيد المتناقص


class AssetCategory(str, enum.Enum):
    equipment = "equipment"         # معدات (ماكينة لحام، كبس...)
    tools = "tools"                 # أدوات يدوية
    measuring = "measuring"         # أجهزة قياس
    furniture = "furniture"         # أثاث ومكاتب
    vehicles = "vehicles"           # مركبات
    other = "other"


# ── Models ─────────────────────────────────────────────
class FixedAsset(Base):
    """أصل ثابت — معدات / أدوات / أجهزة قياس."""
    __tablename__ = "fixed_asset"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    category = Column(Enum(AssetCategory), nullable=False, default=AssetCategory.equipment)
    purchase_cost = Column(Numeric(12, 2), nullable=False)
    current_value = Column(Numeric(12, 2), nullable=False)     # = purchase_cost - مجمع الإهلاك
    salvage_value = Column(Numeric(12, 2), default=0)           # القيمة التخريدية
    useful_life_years = Column(Integer, default=5)               # العمر الإنتاجي بالسنوات
    depreciation_method = Column(
        Enum(DepreciationMethod),
        default=DepreciationMethod.straight_line,
        nullable=False,
    )
    purchase_date = Column(Date, nullable=False)
    supplier_id = Column(Integer, ForeignKey("supplier.id"), nullable=True)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=True)
    notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)

    # Relationships
    supplier = relationship("Supplier", foreign_keys=[supplier_id])
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])
    depreciation_entries = relationship("DepreciationEntry", back_populates="asset")


class DepreciationEntry(Base):
    """قيد إهلاك دوري — يُولَّد شهرياً أو سنوياً."""
    __tablename__ = "depreciation_entry"

    id = Column(Integer, primary_key=True)
    fixed_asset_id = Column(Integer, ForeignKey("fixed_asset.id"), nullable=False)
    period_id = Column(Integer, ForeignKey("financial_period.id"), nullable=True)
    amount = Column(Numeric(12, 2), nullable=False)                  # مبلغ الإهلاك لهذه الفترة
    accumulated_depreciation = Column(Numeric(12, 2), nullable=False)  # المُجمَّع حتى الآن
    book_value_after = Column(Numeric(12, 2), nullable=False)          # القيمة الدفترية بعد الإهلاك
    entry_date = Column(Date, nullable=False)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)

    # Relationships
    asset = relationship("FixedAsset", back_populates="depreciation_entries")
    period = relationship("FinancialPeriod")
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])
