from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import date
from decimal import Decimal
from app.models.fixed_assets import AssetCategory, DepreciationMethod

class DepreciationEntryBase(BaseModel):
    amount: Decimal
    accumulated_depreciation: Decimal
    book_value_after: Decimal
    entry_date: date
    period_id: Optional[int] = None
    recorded_by: int

class DepreciationEntryResponse(DepreciationEntryBase):
    id: int
    fixed_asset_id: int
    model_config = ConfigDict(from_attributes=True)


class FixedAssetBase(BaseModel):
    name: str
    category: AssetCategory = AssetCategory.equipment
    purchase_cost: Decimal
    salvage_value: Decimal = Decimal('0.0')
    useful_life_years: int = 5
    depreciation_method: DepreciationMethod = DepreciationMethod.straight_line
    purchase_date: date
    supplier_id: Optional[int] = None
    notes: Optional[str] = None

class FixedAssetCreate(FixedAssetBase):
    pass

class FixedAssetUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[AssetCategory] = None
    salvage_value: Optional[Decimal] = None
    useful_life_years: Optional[int] = None
    depreciation_method: Optional[DepreciationMethod] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None

class FixedAssetResponse(FixedAssetBase):
    id: int
    current_value: Decimal
    cash_txn_id: Optional[int] = None
    is_active: bool
    recorded_by: int
    depreciation_entries: List[DepreciationEntryResponse] = []
    model_config = ConfigDict(from_attributes=True)
