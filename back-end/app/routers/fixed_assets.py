from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import date
from decimal import Decimal

from app.core.database import get_db
from app.models.fixed_assets import FixedAsset, DepreciationEntry, AssetCategory, DepreciationMethod
from app.schemas.fixed_assets import FixedAssetCreate, FixedAssetUpdate, FixedAssetResponse, DepreciationEntryResponse
from app.core.security import get_current_user, require_role
from app.models.users import Worker, WorkerRole
from app.utils.activity import log_activity

router = APIRouter()

@router.post("/", response_model=FixedAssetResponse, status_code=status.HTTP_201_CREATED)
def create_fixed_asset(asset_in: FixedAssetCreate, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    """Create a new fixed asset."""
    # TODO: integrate with CashTransaction if paid immediately
    new_asset = FixedAsset(
        name=asset_in.name,
        category=asset_in.category,
        purchase_cost=asset_in.purchase_cost,
        current_value=asset_in.purchase_cost,
        salvage_value=asset_in.salvage_value,
        useful_life_years=asset_in.useful_life_years,
        depreciation_method=asset_in.depreciation_method,
        purchase_date=asset_in.purchase_date,
        supplier_id=asset_in.supplier_id,
        notes=asset_in.notes,
        recorded_by=current_user.id
    )
    db.add(new_asset)
    db.commit()
    db.refresh(new_asset)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="fixed_asset", entity_id=new_asset.id, new_value={"name": new_asset.name, "purchase_cost": float(new_asset.purchase_cost)})
    db.commit()
    return new_asset

@router.get("/", response_model=List[FixedAssetResponse])
def get_fixed_assets(status: str = "active", db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    """Get all fixed assets (filter by active/inactive)."""
    q = db.query(FixedAsset)
    if status == "active":
        q = q.filter(FixedAsset.is_active == True)
    elif status == "inactive":
        q = q.filter(FixedAsset.is_active == False)
    return q.all()

@router.get("/{asset_id}", response_model=FixedAssetResponse)
def get_fixed_asset(asset_id: int, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    asset = db.query(FixedAsset).filter(FixedAsset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset

@router.post("/{asset_id}/depreciate", response_model=DepreciationEntryResponse)
def calculate_depreciation(asset_id: int, entry_date: date, period_id: int = None, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    """Calculate and record monthly depreciation for the asset."""
    asset = db.query(FixedAsset).filter(FixedAsset.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    if not asset.is_active:
        raise HTTPException(status_code=400, detail="Cannot depreciate inactive asset")

    if asset.current_value <= asset.salvage_value:
        raise HTTPException(status_code=400, detail="Asset is fully depreciated to its salvage value")

    # Calculate monthly depreciation based on method
    if asset.depreciation_method == DepreciationMethod.straight_line:
        # (Cost - Salvage) / (UsefulLife * 12)
        total_depreciable = asset.purchase_cost - asset.salvage_value
        monthly_amount = total_depreciable / Decimal(asset.useful_life_years * 12)
    else:
        # Simplistic declining balance: 2 / useful_life * book_value / 12 (Double declining)
        # using standard declining balance for monthly
        rate = Decimal('2.0') / Decimal(asset.useful_life_years)
        monthly_amount = (asset.current_value * rate) / Decimal('12.0')

    # Ensure we don't depreciate below salvage value
    if asset.current_value - monthly_amount < asset.salvage_value:
        monthly_amount = asset.current_value - asset.salvage_value

    accumulated = (asset.purchase_cost - asset.current_value) + monthly_amount
    new_book_value = asset.current_value - monthly_amount

    # Create entry
    entry = DepreciationEntry(
        fixed_asset_id=asset.id,
        period_id=period_id,
        amount=monthly_amount,
        accumulated_depreciation=accumulated,
        book_value_after=new_book_value,
        entry_date=entry_date,
        recorded_by=current_user.id
    )
    db.add(entry)
    
    # Update asset
    asset.current_value = new_book_value
    
    db.commit()
    db.refresh(entry)
    log_activity(db=db, worker_id=current_user.id, action="depreciate", entity_type="fixed_asset", entity_id=asset.id, new_value={"amount": float(monthly_amount), "new_book_value": float(new_book_value)})
    db.commit()
    return entry
