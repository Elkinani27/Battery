"""Core Inventory: chemistry_type, cell_model, material_category, material,
   measurement_unit, price_history"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, DateTime,
    ForeignKey, CheckConstraint, JSON,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


# ── Enums ──────────────────────────────────────────────
class FormFactor(str, enum.Enum):
    cylindrical = "cylindrical"
    prismatic = "prismatic"
    pouch = "pouch"


class CellCondition(str, enum.Enum):
    new = "new"
    used = "used"
    refurbished = "refurbished"


class StockClass(str, enum.Enum):
    A = "A"
    B = "B"
    C = "C"


class PriceEntityType(str, enum.Enum):
    cell_model = "cell_model"
    material = "material"


# ── Models ─────────────────────────────────────────────
class ChemistryType(Base):
    __tablename__ = "chemistry_type"

    id = Column(Integer, primary_key=True)
    name = Column(String(50), unique=True, nullable=False)  # NMC / LiFePO4 / LiPo
    nominal_voltage = Column(Numeric(4, 2), nullable=False)
    charge_voltage = Column(Numeric(4, 2), nullable=False)
    cutoff_voltage = Column(Numeric(4, 2), nullable=False)
    cycle_life_min = Column(Integer, nullable=True)
    cycle_life_max = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    cell_models = relationship("CellModel", back_populates="chemistry")
    pack_templates = relationship("PackTemplate", back_populates="chemistry")


class CellModel(Base):
    """LEGACY: read-only.

    Cells were merged into the unified :class:`Material` table with
    ``category.name == "Cell"``. New cells must be created as Materials
    in that category. This model is retained so existing rows remain
    queryable for historical FIFO batches and order BOM displays.
    """

    __tablename__ = "cell_model"

    id = Column(Integer, primary_key=True)
    chemistry_id = Column(Integer, ForeignKey("chemistry_type.id"), nullable=False)
    name = Column(String(100), nullable=False)  # Samsung 30Q / EVE LF280K
    form_factor = Column(Enum(FormFactor), nullable=False)
    size_code = Column(String(20), nullable=True)  # 18650 / 21700 / 280Ah
    condition = Column(Enum(CellCondition), nullable=False, default=CellCondition.new)
    capacity_mah = Column(Integer, nullable=False)
    nominal_voltage = Column(Numeric(4, 2), nullable=False)
    max_discharge_amps = Column(Numeric(6, 2), nullable=True)
    weight_grams = Column(Numeric(8, 2), nullable=True)
    cost_retail = Column(Numeric(10, 2), nullable=True)
    cost_wholesale = Column(Numeric(10, 2), nullable=True)
    stock_qty = Column(Integer, default=0, nullable=False)
    min_stock_level = Column(Integer, default=0, nullable=False)
    default_warranty_months = Column(Integer, nullable=True)
    brand = Column(String(50), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    chemistry = relationship("ChemistryType", back_populates="cell_models")
    batches = relationship("CellBatch", back_populates="cell_model")
    supplier_cells = relationship("SupplierCell", back_populates="cell_model")


class MeasurementUnit(Base):
    __tablename__ = "measurement_unit"

    id = Column(Integer, primary_key=True)
    name = Column(String(50), unique=True, nullable=False)  # قطعة / متر / كجم / لتر / طقم

    # Relationships
    materials = relationship("Material", back_populates="measurement_unit")


class MaterialCategory(Base):
    __tablename__ = "material_category"

    id = Column(Integer, primary_key=True)
    name = Column(String(100), unique=True, nullable=False)
    icon = Column(String(50), nullable=True)
    attributes = Column(JSON, default=list, nullable=False)  # [{"label": "...", "type": "text|number"}]

    # Relationships
    materials = relationship("Material", back_populates="category")


class Material(Base):
    __tablename__ = "material"

    id = Column(Integer, primary_key=True)
    category_id = Column(Integer, ForeignKey("material_category.id"), nullable=False)
    name = Column(String(200), nullable=False)
    unit_id = Column(Integer, ForeignKey("measurement_unit.id"), nullable=True)
    unit_label = Column(String(20), nullable=True)  # fallback label if no FK
    unit_cost = Column(Numeric(10, 2), nullable=True)
    stock_qty = Column(Integer, default=0, nullable=False)
    min_stock_level = Column(Integer, default=0, nullable=False)
    stock_class = Column(Enum(StockClass), nullable=True)
    specs = Column(Text, nullable=True)
    attributes_data = Column(JSON, default=dict, nullable=False)  # dynamic attrs from category
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    category = relationship("MaterialCategory", back_populates="materials")
    measurement_unit = relationship("MeasurementUnit", back_populates="materials")
    supplier_materials = relationship("SupplierMaterial", back_populates="material")


class PriceHistory(Base):
    __tablename__ = "price_history"

    id = Column(Integer, primary_key=True)
    entity_type = Column(Enum(PriceEntityType), nullable=False)
    entity_id = Column(Integer, nullable=False)
    old_price = Column(Numeric(10, 2), nullable=False)
    new_price = Column(Numeric(10, 2), nullable=False)
    change_reason = Column(String(200), nullable=True)
    changed_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    changed_at = Column(DateTime, nullable=False)

    __table_args__ = (
        CheckConstraint(
            "entity_type IN ('cell_model', 'material') AND entity_id IS NOT NULL",
            name="chk_price_entity",
        ),
    )

    # Relationships
    worker = relationship("Worker")
