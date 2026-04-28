"""Schemas for Inventory: Cells, Materials, Categories, Units, Transactions."""

from pydantic import BaseModel, Field
from typing import Optional, List, Any
from decimal import Decimal
from datetime import datetime


# ── Measurement Units ──────────────────────────────────
class UnitBase(BaseModel):
    name: str

class UnitResponse(UnitBase):
    id: int
    class Config:
        from_attributes = True


# ── Material Categories ────────────────────────────────
class CategoryBase(BaseModel):
    name: str
    icon: Optional[str] = None
    attributes: list = Field(default_factory=list)  # [{"label": "...", "type": "text"}]

class CategoryResponse(CategoryBase):
    id: int
    class Config:
        from_attributes = True


# ── Cell Models ────────────────────────────────────────
class CellModelBase(BaseModel):
    chemistry_id: int
    name: str
    form_factor: str
    size_code: Optional[str] = None
    condition: str = "new"
    capacity_mah: int
    nominal_voltage: Decimal
    max_discharge_amps: Optional[Decimal] = None
    weight_grams: Optional[Decimal] = None
    cost_retail: Optional[Decimal] = None
    cost_wholesale: Optional[Decimal] = None
    stock_qty: int = 0
    min_stock_level: int = 0
    brand: Optional[str] = None

class CellModelCreate(CellModelBase):
    pass

class CellModelUpdate(BaseModel):
    name: Optional[str] = None
    cost_retail: Optional[Decimal] = None
    cost_wholesale: Optional[Decimal] = None
    stock_qty: Optional[int] = None
    min_stock_level: Optional[int] = None
    is_active: Optional[bool] = None

class CellModelResponse(CellModelBase):
    id: int
    is_active: bool
    class Config:
        from_attributes = True


# ── Materials ──────────────────────────────────────────
class MaterialBase(BaseModel):
    category_id: int
    name: str
    unit_id: Optional[int] = None
    unit_label: Optional[str] = None
    unit_cost: Optional[Decimal] = None
    stock_qty: int = 0
    min_stock_level: int = 0
    specs: Optional[str] = None
    attributes_data: dict = Field(default_factory=dict)

class MaterialCreate(MaterialBase):
    pass

class MaterialUpdate(BaseModel):
    name: Optional[str] = None
    unit_cost: Optional[Decimal] = None
    stock_qty: Optional[int] = None
    min_stock_level: Optional[int] = None
    is_active: Optional[bool] = None
    attributes_data: Optional[dict] = None

class MaterialResponse(MaterialBase):
    id: int
    is_active: bool
    class Config:
        from_attributes = True


# ── Inventory Transactions ─────────────────────────────
class InventoryTxnCreate(BaseModel):
    cell_model_id: Optional[int] = None
    material_id: Optional[int] = None
    txn_type: str  # stock_in | stock_out | adjustment | purchase | consume | opening_balance | customer_return
    quantity: Decimal
    unit_cost: Optional[Decimal] = None
    ref_type: Optional[str] = None
    ref_id: Optional[int] = None
    invoice_number: Optional[str] = None
    notes: Optional[str] = None
    
    # Financial Integration Fields
    supplier_id: Optional[int] = None
    payment_method: Optional[str] = None
    paid_amount: Optional[Decimal] = 0

class InventoryTxnResponse(BaseModel):
    id: int
    cell_model_id: Optional[int] = None
    material_id: Optional[int] = None
    recorded_by: int
    txn_type: str
    quantity: Decimal
    unit_cost: Optional[Decimal] = None
    total_cost: Optional[Decimal] = None
    ref_type: Optional[str] = None
    ref_id: Optional[int] = None
    invoice_number: Optional[str] = None
    supplier_id: Optional[int] = None
    cash_txn_id: Optional[int] = None
    notes: Optional[str] = None
    created_at: datetime
    class Config:
        from_attributes = True


# ── Chemistry Types ────────────────────────────────────
class ChemistryResponse(BaseModel):
    id: int
    name: str
    nominal_voltage: Decimal
    charge_voltage: Decimal
    cutoff_voltage: Decimal
    class Config:
        from_attributes = True


# ── Inventory Batches (FIFO) ───────────────────────────
class BatchResponse(BaseModel):
    id: int
    cell_model_id: Optional[int] = None
    material_id: Optional[int] = None
    purchase_txn_id: Optional[int] = None
    purchased_qty: Decimal
    remaining_qty: Decimal
    unit_cost: Decimal
    purchased_at: datetime
    class Config:
        from_attributes = True

class BatchConsumptionResponse(BaseModel):
    id: int
    batch_id: int
    txn_id: int
    quantity: Decimal
    unit_cost: Decimal
    cogs: Decimal
    class Config:
        from_attributes = True
