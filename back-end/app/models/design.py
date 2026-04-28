"""Pack Design: pack_template, bom_line"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum,
    ForeignKey, CheckConstraint,
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


class BomItemType(str, enum.Enum):
    cell = "cell"
    material = "material"


class PackTemplate(Base):
    __tablename__ = "pack_template"

    id = Column(Integer, primary_key=True)
    chemistry_id = Column(Integer, ForeignKey("chemistry_type.id"), nullable=False)
    name = Column(String(200), nullable=False)  # باك سكوتر 48V 15Ah
    series_count = Column(Integer, nullable=False)
    parallel_count = Column(Integer, nullable=False)
    total_cells = Column(Integer, nullable=False)
    nominal_voltage = Column(Numeric(6, 2), nullable=False)
    capacity_ah = Column(Numeric(8, 2), nullable=False)
    capacity_wh = Column(Numeric(10, 2), nullable=True)
    target_app = Column(String(100), nullable=True)
    estimated_cost = Column(Numeric(10, 2), nullable=True)
    suggested_price = Column(Numeric(10, 2), nullable=True)
    default_labor_hours = Column(Numeric(5, 2), nullable=True)
    warranty_months = Column(Integer, nullable=True)
    assembly_notes = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    chemistry = relationship("ChemistryType", back_populates="pack_templates")
    bom_lines = relationship("BomLine", back_populates="template")


class BomLine(Base):
    __tablename__ = "bom_line"

    id = Column(Integer, primary_key=True)
    template_id = Column(Integer, ForeignKey("pack_template.id"), nullable=False)
    item_type = Column(Enum(BomItemType), nullable=False)
    cell_model_id = Column(Integer, ForeignKey("cell_model.id"), nullable=True)
    material_id = Column(Integer, ForeignKey("material.id"), nullable=True)
    quantity = Column(Numeric(10, 2), nullable=False)
    notes = Column(Text, nullable=True)

    __table_args__ = (
        CheckConstraint(
            "(item_type = 'cell' AND cell_model_id IS NOT NULL AND material_id IS NULL) "
            "OR (item_type = 'material' AND material_id IS NOT NULL AND cell_model_id IS NULL)",
            name="chk_bom_item",
        ),
    )

    # Relationships
    template = relationship("PackTemplate", back_populates="bom_lines")
    cell_model = relationship("CellModel")
    material = relationship("Material")
