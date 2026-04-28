"""
Data Migration: CellModel → Material (Unified Inventory)

This script migrates existing cell_model records into the material table
under the 'Cell' category, preserving all data as attributes_data.

Run this ONCE from the project root:
    python migrate_cells_to_materials.py
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "back-end"))

from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models.core_inventory import CellModel, MaterialCategory, Material, MeasurementUnit


def migrate():
    db: Session = SessionLocal()
    
    try:
        # 1. Ensure 'Cell' category exists
        cell_cat = db.query(MaterialCategory).filter(MaterialCategory.name == "Cell").first()
        if not cell_cat:
            print("❌ Category 'Cell' not found! Please create it in InventorySettings first.")
            return
        
        print(f"✅ Found Cell category (ID: {cell_cat.id})")
        
        # 2. Ensure 'قطعة' unit exists
        unit = db.query(MeasurementUnit).filter(MeasurementUnit.name == "قطعة").first()
        unit_id = unit.id if unit else None
        
        # 3. Get all existing CellModel records
        cells = db.query(CellModel).all()
        if not cells:
            print("ℹ️  No CellModel records found to migrate.")
            return
        
        print(f"📦 Found {len(cells)} cells to migrate...")
        
        migrated = 0
        skipped = 0
        
        for cell in cells:
            # Check if already migrated (by name match)
            existing = db.query(Material).filter(
                Material.name == cell.name,
                Material.category_id == cell_cat.id
            ).first()
            
            if existing:
                print(f"  ⏭  '{cell.name}' already exists as Material #{existing.id}, skipping")
                skipped += 1
                continue
            
            # Map chemistry_id to chemistry code
            chem_map = {1: "li_ion", 2: "lifepo4", 3: "lto", 4: "lipo"}
            chem_code = chem_map.get(cell.chemistry_id, "li_ion")
            
            # Build attributes_data
            attrs = {
                "chemistry": chem_code,
                "capacity_mah": cell.capacity_mah,
                "max_continuous_discharge_c": float(cell.max_discharge_amps / (cell.capacity_mah / 1000)) if cell.max_discharge_amps and cell.capacity_mah else 1.0,
                "max_pulse_discharge_c": float(cell.max_discharge_amps / (cell.capacity_mah / 1000) * 1.5) if cell.max_discharge_amps and cell.capacity_mah else 1.5,
                "nominal_voltage": float(cell.nominal_voltage) if cell.nominal_voltage else 3.7,
                "cell_shape": cell.size_code or (cell.form_factor.value if cell.form_factor else "18650"),
                "brand": cell.brand or "",
                "condition": cell.condition.value if cell.condition else "new",
                "weight_grams": float(cell.weight_grams) if cell.weight_grams else None,
            }
            # Remove None values
            attrs = {k: v for k, v in attrs.items() if v is not None}
            
            mat = Material(
                category_id=cell_cat.id,
                name=cell.name,
                unit_id=unit_id,
                unit_label="قطعة",
                unit_cost=cell.cost_retail,
                stock_qty=cell.stock_qty,
                min_stock_level=cell.min_stock_level,
                attributes_data=attrs,
                is_active=cell.is_active,
            )
            db.add(mat)
            db.flush()
            migrated += 1
            print(f"  ✅ '{cell.name}' → Material #{mat.id} ({chem_code}, {cell.capacity_mah}mAh, stock: {cell.stock_qty})")
        
        db.commit()
        print(f"\n🎉 Migration complete: {migrated} migrated, {skipped} skipped")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Migration failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    migrate()
