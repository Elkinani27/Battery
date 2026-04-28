"""
Seed script: Add 9 material categories with attributes + default materials.
Run: python seed_categories.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from app.core.database import SessionLocal
from app.models.core_inventory import MaterialCategory, Material, MeasurementUnit

db = SessionLocal()

# ══════════════════════════════════════════════════════════
#  1. Measurement Units
# ══════════════════════════════════════════════════════════
UNITS = ["قطعة", "متر", "كجم", "ورقة", "باكيت"]
unit_map = {}
for uname in UNITS:
    existing = db.query(MeasurementUnit).filter(MeasurementUnit.name == uname).first()
    if existing:
        unit_map[uname] = existing.id
    else:
        u = MeasurementUnit(name=uname)
        db.add(u)
        db.flush()
        unit_map[uname] = u.id
        print(f"  + Unit: {uname} (id={u.id})")

db.commit()
print(f"Units ready: {unit_map}")

# ══════════════════════════════════════════════════════════
#  2. Categories + Attributes + Default Materials
# ══════════════════════════════════════════════════════════

CATEGORIES = [
    # ── 1. Cell ──
    {
        "name": "Cell",
        "icon": "battery",
        "attributes": [
            {"label": "chemistry", "type": "select", "options": ["li_ion", "lifepo4", "lto"]},
            {"label": "cell_shape", "type": "select", "options": ["18650", "21700", "26650", "prismatic", "pouch"]},
            {"label": "capacity_mah", "type": "number"},
            {"label": "max_continuous_discharge_c", "type": "number"},
            {"label": "max_pulse_discharge_c", "type": "number"},
            {"label": "brand", "type": "text"},
            {"label": "model", "type": "text"},
            {"label": "grade", "type": "select", "options": ["A", "B", "C"]},
        ],
        "materials": [
            {"name": "Samsung 30Q 18650", "unit": "قطعة", "cost": 45, "stock": 200, "min_stock": 100,
             "attrs": {"chemistry": "li_ion", "cell_shape": "18650", "capacity_mah": 3000, "nominal_voltage": 3.6, "max_voltage": 4.2, "min_voltage": 2.5, "max_continuous_discharge_c": 5, "max_pulse_discharge_c": 8, "brand": "Samsung", "model": "30Q", "grade": "A"}},
            {"name": "Samsung 50E 21700", "unit": "قطعة", "cost": 65, "stock": 150, "min_stock": 80,
             "attrs": {"chemistry": "li_ion", "cell_shape": "21700", "capacity_mah": 5000, "nominal_voltage": 3.6, "max_voltage": 4.2, "min_voltage": 2.5, "max_continuous_discharge_c": 2, "max_pulse_discharge_c": 4, "brand": "Samsung", "model": "50E", "grade": "A"}},
            {"name": "EVE LF280K LiFePO4", "unit": "قطعة", "cost": 350, "stock": 50, "min_stock": 20,
             "attrs": {"chemistry": "lifepo4", "cell_shape": "prismatic", "capacity_mah": 280000, "nominal_voltage": 3.2, "max_voltage": 3.65, "min_voltage": 2.5, "max_continuous_discharge_c": 1, "max_pulse_discharge_c": 2, "brand": "EVE", "model": "LF280K", "grade": "A"}},
            {"name": "Molicel P42A 21700", "unit": "قطعة", "cost": 70, "stock": 100, "min_stock": 50,
             "attrs": {"chemistry": "li_ion", "cell_shape": "21700", "capacity_mah": 4200, "nominal_voltage": 3.6, "max_voltage": 4.2, "min_voltage": 2.5, "max_continuous_discharge_c": 10, "max_pulse_discharge_c": 15, "brand": "Molicel", "model": "P42A", "grade": "A"}},
        ]
    },

    # ── 2. BMS ──
    {
        "name": "BMS",
        "icon": "cpu",
        "attributes": [
            {"label": "chemistry", "type": "select", "options": ["li_ion", "lifepo4", "lto"]},
            {"label": "series_s", "type": "number"},
            {"label": "continuous_current_a", "type": "number"},
            {"label": "peak_current_a", "type": "number"},
            {"label": "balance_current_ma", "type": "number"},
            {"label": "has_bluetooth", "type": "boolean"},
            {"label": "port_type", "type": "select", "options": ["common_port", "separate_port"]},
            {"label": "brand", "type": "text"},
            {"label": "model", "type": "text"},
        ],
        "materials": [
            {"name": "BMS 13S 30A Li-ion", "unit": "قطعة", "cost": 120, "stock": 20, "min_stock": 5,
             "attrs": {"chemistry": "li_ion", "series_s": 13, "continuous_current_a": 30, "peak_current_a": 60, "balance_current_ma": 60, "has_bluetooth": False, "port_type": "common_port", "brand": "JBD", "model": "SP13S003"}},
            {"name": "BMS 16S 40A Li-ion Bluetooth", "unit": "قطعة", "cost": 250, "stock": 10, "min_stock": 3,
             "attrs": {"chemistry": "li_ion", "series_s": 16, "continuous_current_a": 40, "peak_current_a": 80, "balance_current_ma": 100, "has_bluetooth": True, "port_type": "separate_port", "brand": "JBD", "model": "SP16S004-BT"}},
            {"name": "BMS 4S 100A LiFePO4", "unit": "قطعة", "cost": 180, "stock": 15, "min_stock": 5,
             "attrs": {"chemistry": "lifepo4", "series_s": 4, "continuous_current_a": 100, "peak_current_a": 200, "balance_current_ma": 80, "has_bluetooth": False, "port_type": "common_port", "brand": "Daly", "model": "4S100A"}},
            {"name": "BMS 8S 60A LiFePO4 Bluetooth", "unit": "قطعة", "cost": 300, "stock": 8, "min_stock": 3,
             "attrs": {"chemistry": "lifepo4", "series_s": 8, "continuous_current_a": 60, "peak_current_a": 120, "balance_current_ma": 100, "has_bluetooth": True, "port_type": "separate_port", "brand": "JBD", "model": "8S60A-BT"}},
        ]
    },

    # ── 3. Nickel Strip ──
    {
        "name": "Nickel Strip",
        "icon": "ruler",
        "attributes": [
            {"label": "material", "type": "select", "options": ["pure_nickel", "nickel_plated_steel"]},
            {"label": "width_mm", "type": "number"},
            {"label": "thickness_mm", "type": "number"},
            {"label": "purchase_unit", "type": "select", "options": ["kg", "meter"]},
            {"label": "weight_per_meter_g", "type": "number"},
        ],
        "materials": [
            {"name": "نيكل نقي 8mm × 0.15mm", "unit": "متر", "cost": 5, "stock": 100, "min_stock": 30,
             "attrs": {"material": "pure_nickel", "width_mm": 8, "thickness_mm": 0.15, "purchase_unit": "meter", "weight_per_meter_g": 10.7}},
            {"name": "نيكل نقي 10mm × 0.2mm", "unit": "متر", "cost": 8, "stock": 50, "min_stock": 20,
             "attrs": {"material": "pure_nickel", "width_mm": 10, "thickness_mm": 0.2, "purchase_unit": "meter", "weight_per_meter_g": 17.8}},
            {"name": "نيكل مطلي 8mm × 0.15mm", "unit": "كجم", "cost": 200, "stock": 5, "min_stock": 2,
             "attrs": {"material": "nickel_plated_steel", "width_mm": 8, "thickness_mm": 0.15, "purchase_unit": "kg", "weight_per_meter_g": 9.5}},
        ]
    },

    # ── 4. Cell Bracket ──
    {
        "name": "Cell Bracket",
        "icon": "grid",
        "attributes": [
            {"label": "cell_size", "type": "select", "options": ["18650", "21700", "26650"]},
            {"label": "material", "type": "select", "options": ["plastic", "cardboard"]},
            {"label": "cells_per_bracket", "type": "number"},
            {"label": "color", "type": "text"},
        ],
        "materials": [
            {"name": "حامل 18650 بلاستيك (6 خلايا)", "unit": "قطعة", "cost": 3, "stock": 200, "min_stock": 50,
             "attrs": {"cell_size": "18650", "material": "plastic", "cells_per_bracket": 6, "color": "أبيض"}},
            {"name": "حامل 21700 بلاستيك (4 خلايا)", "unit": "قطعة", "cost": 4, "stock": 150, "min_stock": 50,
             "attrs": {"cell_size": "21700", "material": "plastic", "cells_per_bracket": 4, "color": "أسود"}},
            {"name": "حامل 18650 كرتون (4 خلايا)", "unit": "قطعة", "cost": 1.5, "stock": 300, "min_stock": 100,
             "attrs": {"cell_size": "18650", "material": "cardboard", "cells_per_bracket": 4, "color": "بني"}},
        ]
    },

    # ── 5. Insulator Rings ──
    {
        "name": "Insulator Rings",
        "icon": "circle",
        "attributes": [
            {"label": "cell_size", "type": "select", "options": ["18650", "21700", "26650"]},
            {"label": "material", "type": "select", "options": ["pvc", "kapton", "paper"]},
            {"label": "position", "type": "select", "options": ["positive_cap", "full_wrap"]},
            {"label": "purchase_unit", "type": "select", "options": ["piece", "pack"]},
            {"label": "pieces_per_pack", "type": "number"},
        ],
        "materials": [
            {"name": "حلقة عازلة 18650 PVC (موجب)", "unit": "قطعة", "cost": 0.25, "stock": 1000, "min_stock": 200,
             "attrs": {"cell_size": "18650", "material": "pvc", "position": "positive_cap", "purchase_unit": "piece", "pieces_per_pack": 0}},
            {"name": "حلقة عازلة 21700 PVC (موجب)", "unit": "قطعة", "cost": 0.30, "stock": 800, "min_stock": 200,
             "attrs": {"cell_size": "21700", "material": "pvc", "position": "positive_cap", "purchase_unit": "piece", "pieces_per_pack": 0}},
            {"name": "باكيت حلقات 18650 Kapton (100 قطعة)", "unit": "باكيت", "cost": 30, "stock": 10, "min_stock": 3,
             "attrs": {"cell_size": "18650", "material": "kapton", "position": "positive_cap", "purchase_unit": "pack", "pieces_per_pack": 100}},
        ]
    },

    # ── 6. Insulator Paper ──
    {
        "name": "Insulator Paper",
        "icon": "file",
        "attributes": [
            {"label": "material", "type": "select", "options": ["fish_paper", "kapton", "nomex"]},
            {"label": "width_mm", "type": "number"},
            {"label": "thickness_mm", "type": "number"},
            {"label": "purchase_unit", "type": "select", "options": ["meter", "sheet", "kg"]},
            {"label": "max_temp_c", "type": "number"},
        ],
        "materials": [
            {"name": "ورق عازل Fish Paper 100mm", "unit": "متر", "cost": 8, "stock": 50, "min_stock": 15,
             "attrs": {"material": "fish_paper", "width_mm": 100, "thickness_mm": 0.2, "purchase_unit": "meter", "max_temp_c": 130}},
            {"name": "ورق Kapton 50mm", "unit": "متر", "cost": 25, "stock": 20, "min_stock": 5,
             "attrs": {"material": "kapton", "width_mm": 50, "thickness_mm": 0.05, "purchase_unit": "meter", "max_temp_c": 400}},
            {"name": "ورق Nomex 100mm", "unit": "متر", "cost": 15, "stock": 30, "min_stock": 10,
             "attrs": {"material": "nomex", "width_mm": 100, "thickness_mm": 0.3, "purchase_unit": "meter", "max_temp_c": 220}},
        ]
    },

    # ── 7. PVC Heat Shrink ──
    {
        "name": "PVC Heat Shrink",
        "icon": "flame",
        "attributes": [
            {"label": "diameter_mm", "type": "number"},
            {"label": "shrink_ratio", "type": "select", "options": ["2:1", "3:1"]},
            {"label": "color", "type": "text"},
            {"label": "purchase_unit", "type": "select", "options": ["meter", "kg"]},
            {"label": "weight_per_meter_g", "type": "number"},
        ],
        "materials": [
            {"name": "PVC حراري 40mm أسود", "unit": "متر", "cost": 4, "stock": 50, "min_stock": 15,
             "attrs": {"diameter_mm": 40, "shrink_ratio": "2:1", "color": "أسود", "purchase_unit": "meter", "weight_per_meter_g": 15}},
            {"name": "PVC حراري 60mm أزرق", "unit": "متر", "cost": 6, "stock": 40, "min_stock": 10,
             "attrs": {"diameter_mm": 60, "shrink_ratio": "2:1", "color": "أزرق", "purchase_unit": "meter", "weight_per_meter_g": 22}},
            {"name": "PVC حراري 100mm أسود", "unit": "متر", "cost": 10, "stock": 30, "min_stock": 10,
             "attrs": {"diameter_mm": 100, "shrink_ratio": "2:1", "color": "أسود", "purchase_unit": "meter", "weight_per_meter_g": 38}},
        ]
    },

    # ── 8. Power Cable ──
    {
        "name": "Power Cable",
        "icon": "zap",
        "attributes": [
            {"label": "gauge_awg", "type": "number"},
            {"label": "cross_section_mm2", "type": "number"},
            {"label": "color", "type": "select", "options": ["red", "black", "yellow", "other"]},
            {"label": "max_current_a", "type": "number"},
            {"label": "insulation", "type": "select", "options": ["pvc", "silicone"]},
            {"label": "purchase_unit", "type": "select", "options": ["meter", "kg"]},
            {"label": "weight_per_meter_g", "type": "number"},
        ],
        "materials": [
            {"name": "سيليكون 10AWG أحمر", "unit": "متر", "cost": 8, "stock": 50, "min_stock": 15,
             "attrs": {"gauge_awg": 10, "cross_section_mm2": 5.26, "color": "red", "max_current_a": 40, "insulation": "silicone", "purchase_unit": "meter", "weight_per_meter_g": 65}},
            {"name": "سيليكون 10AWG أسود", "unit": "متر", "cost": 8, "stock": 50, "min_stock": 15,
             "attrs": {"gauge_awg": 10, "cross_section_mm2": 5.26, "color": "black", "max_current_a": 40, "insulation": "silicone", "purchase_unit": "meter", "weight_per_meter_g": 65}},
            {"name": "سيليكون 12AWG أحمر", "unit": "متر", "cost": 5, "stock": 60, "min_stock": 20,
             "attrs": {"gauge_awg": 12, "cross_section_mm2": 3.31, "color": "red", "max_current_a": 25, "insulation": "silicone", "purchase_unit": "meter", "weight_per_meter_g": 42}},
            {"name": "سيليكون 14AWG أسود", "unit": "متر", "cost": 3, "stock": 80, "min_stock": 25,
             "attrs": {"gauge_awg": 14, "cross_section_mm2": 2.08, "color": "black", "max_current_a": 15, "insulation": "silicone", "purchase_unit": "meter", "weight_per_meter_g": 28}},
        ]
    },

    # ── 9. Connector ──
    {
        "name": "Connector",
        "icon": "plug",
        "attributes": [
            {"label": "connector_type", "type": "select", "options": ["XT30", "XT60", "XT90", "Anderson", "DC_Jack", "XT150", "other"]},
            {"label": "rated_current_a", "type": "number"},
            {"label": "rated_voltage_v", "type": "number"},
            {"label": "gender", "type": "select", "options": ["male", "female", "pair"]},
            {"label": "usage", "type": "select", "options": ["discharge", "charge", "both"]},
        ],
        "materials": [
            {"name": "XT60 ذكر", "unit": "قطعة", "cost": 5, "stock": 50, "min_stock": 20,
             "attrs": {"connector_type": "XT60", "rated_current_a": 60, "rated_voltage_v": 60, "gender": "male", "usage": "discharge"}},
            {"name": "XT60 أنثى", "unit": "قطعة", "cost": 5, "stock": 50, "min_stock": 20,
             "attrs": {"connector_type": "XT60", "rated_current_a": 60, "rated_voltage_v": 60, "gender": "female", "usage": "discharge"}},
            {"name": "XT90 زوج", "unit": "قطعة", "cost": 12, "stock": 30, "min_stock": 10,
             "attrs": {"connector_type": "XT90", "rated_current_a": 90, "rated_voltage_v": 60, "gender": "pair", "usage": "discharge"}},
            {"name": "XT30 زوج", "unit": "قطعة", "cost": 4, "stock": 40, "min_stock": 15,
             "attrs": {"connector_type": "XT30", "rated_current_a": 30, "rated_voltage_v": 30, "gender": "pair", "usage": "charge"}},
            {"name": "Anderson 50A", "unit": "قطعة", "cost": 15, "stock": 20, "min_stock": 10,
             "attrs": {"connector_type": "Anderson", "rated_current_a": 50, "rated_voltage_v": 60, "gender": "pair", "usage": "both"}},
            {"name": "DC Jack شحن", "unit": "قطعة", "cost": 3, "stock": 60, "min_stock": 20,
             "attrs": {"connector_type": "DC_Jack", "rated_current_a": 5, "rated_voltage_v": 60, "gender": "female", "usage": "charge"}},
        ]
    },
]


# ── Delete old test data ──
print("\nCleaning old test data...")
db.query(Material).delete()
db.query(MaterialCategory).delete()
db.commit()
print("  Done.")

# ── Insert categories + materials ──
total_mats = 0
for cat_data in CATEGORIES:
    cat = MaterialCategory(
        name=cat_data["name"],
        icon=cat_data.get("icon"),
        attributes=cat_data["attributes"],
    )
    db.add(cat)
    db.flush()
    print(f"\n+ Category: {cat.name} (id={cat.id}, {len(cat_data['attributes'])} attrs)")

    for mat_data in cat_data["materials"]:
        mat = Material(
            category_id=cat.id,
            name=mat_data["name"],
            unit_id=unit_map.get(mat_data["unit"]),
            unit_label=mat_data["unit"],
            unit_cost=mat_data["cost"],
            stock_qty=mat_data["stock"],
            min_stock_level=mat_data["min_stock"],
            attributes_data=mat_data["attrs"],
            is_active=True,
        )
        db.add(mat)
        total_mats += 1
        print(f"  + {mat.name} | stock={mat.stock_qty} | min={mat.min_stock_level}")

db.commit()
print(f"\n{'='*50}")
print(f"DONE! {len(CATEGORIES)} categories + {total_mats} materials seeded.")
print(f"{'='*50}")
db.close()
