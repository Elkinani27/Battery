"""Calculator Router — Battery estimation & pricing API"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.users import Worker
from app.models.core_inventory import Material, MaterialCategory
from app.schemas.calculator import CalculatorInput, PricingInput
from app.services.battery_calculator import calculate_battery_options, apply_profit

router = APIRouter(prefix="/calculator", tags=["Calculator"])


def _get_materials_by_category(db: Session) -> tuple:
    """Load all materials grouped by category name"""
    categories = db.query(MaterialCategory).all()
    cat_map = {c.id: c.name for c in categories}

    all_materials = db.query(Material).filter(Material.is_active == True).all()

    bmss = []
    cells = []
    by_cat = {}

    for m in all_materials:
        cat_name = cat_map.get(m.category_id, "")
        item = {
            "id": m.id,
            "name": m.name,
            "category_id": m.category_id,
            "unit_cost": float(m.unit_cost) if m.unit_cost else 0,
            "stock_qty": m.stock_qty or 0,
            "unit_label": m.unit_label,
            "attributes_data": m.attributes_data or {},
        }
        if cat_name == "BMS":
            bmss.append(item)
        elif cat_name.lower() == "cell" or cat_name == "خلايا البطاريات":
            attrs = m.attributes_data or {}
            chem_code = attrs.get("chemistry", "li_ion")
            
            # Infer nominal voltage based on chemistry if not explicitly provided
            default_nom_v = 3.2 if chem_code == "lifepo4" else (2.3 if chem_code == "lto" else 3.7)
            nom_v = float(attrs.get("nominal_voltage", default_nom_v))
            
            # The battery_calculator expects max/min voltages. Using defaults based on chem
            max_v = nom_v + (0.45 if chem_code == "lifepo4" else (0.5 if chem_code == "li_ion" else 0.5))
            min_v = nom_v - (0.7 if chem_code == "lifepo4" else (0.7 if chem_code == "li_ion" else 0.8))
            
            # Use attributes if provided, else fallback to defaults
            item["attributes_data"] = {
                "chemistry": chem_code,
                "nominal_voltage": nom_v,
                "capacity_mah": attrs.get("capacity_mah", 2600),
                "max_voltage": max_v,
                "min_voltage": min_v,
                "max_continuous_discharge_c": attrs.get("max_continuous_discharge_c", 1.0),
                "max_pulse_discharge_c": attrs.get("max_pulse_discharge_c", 1.5),
                "cell_shape": attrs.get("cell_shape", "18650"),
            }
            cells.append(item)
        else:
            by_cat.setdefault(cat_name, []).append(item)

    return cells, bmss, by_cat


@router.post("/calculate")
def calculate(data: CalculatorInput, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    """حساب كل خيارات البطارية حسب المدخلات"""
    cells, bmss, by_cat = _get_materials_by_category(db)

    options = calculate_battery_options(
        target_voltage=data.target_voltage,
        target_capacity_ah=data.target_capacity_ah,
        chemistry=data.chemistry,
        cells=cells,
        bmss=bmss,
        materials_by_cat=by_cat,
        target_current_a=data.target_current_a,
    )

    return {"options": options, "count": len(options)}


@router.post("/price")
def price(data: PricingInput, current_user: Worker = Depends(get_current_user)):
    """تطبيق هامش ربح على التكلفة"""
    result = apply_profit(
        total_cost=data.total_cost,
        profit_type=data.profit_type,
        profit_value=data.profit_value,
    )
    return result
