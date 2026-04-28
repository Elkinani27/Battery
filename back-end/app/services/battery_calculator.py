"""
Battery Calculator Service — تقدير وتسعير فقط (لا يسحب من المخزون)

الدوال:
  - suggest_s_count: حساب عدد التوالي
  - pick_bms: اختيار BMS مناسب
  - calc_nickel_meters: حساب طول النيكل
  - pick_connector: اختيار كونكتور حسب التيار
  - calculate_battery_options: الدالة الرئيسية
  - apply_profit: إضافة هامش ربح
"""
from math import ceil


def r2(v):
    """تقريب لرقمين بعد الفاصلة"""
    return round(float(v), 2) if v else 0


# ─────────────────────────────────────────────────────────
#  Suggest S count (عدد التوالي)
# ─────────────────────────────────────────────────────────
def suggest_s_count(target_voltage: float, cell_nominal_v: float) -> int:
    """عدد الخلايا على التوالي لتحقيق الفولت المطلوب"""
    if cell_nominal_v <= 0:
        return 0
    return ceil(target_voltage / cell_nominal_v)


# ─────────────────────────────────────────────────────────
#  Pick BMS
# ─────────────────────────────────────────────────────────
def pick_bms(chemistry: str, s_count: int, min_current_a: float, bms_list: list) -> dict | None:
    """
    اختيار أنسب BMS:
      - نفس الكيمياء
      - نفس S (series_s == s_count)
      - تيار مستمر >= المطلوب
    يفضل الأقل تيار مستمر (الأرخص غالباً)
    """
    candidates = []
    for bms in bms_list:
        a = bms.get("attributes_data", {})
        if a.get("chemistry") != chemistry:
            continue
        if a.get("series_s") != s_count:
            continue
        cont = a.get("continuous_current_a", 0)
        if cont >= min_current_a:
            candidates.append(bms)

    if not candidates:
        return None

    # الأقرب للتيار المطلوب (الأرخص عادة)
    candidates.sort(key=lambda b: b.get("attributes_data", {}).get("continuous_current_a", 999))
    return candidates[0]


# ─────────────────────────────────────────────────────────
#  Calc Nickel meters
# ─────────────────────────────────────────────────────────
def calc_nickel_meters(total_cells: int, s_count: int) -> float:
    """
    حساب طول النيكل المطلوب تقريبياً:
    - كل وصلة بين خليتين ≈ 0.04م (4سم)
    - عدد الوصلات ≈ (total_cells - s_count) للتوازي + (s_count - 1) للتوالي
    - إضافة 20% احتياط
    """
    connections = total_cells + s_count  # تقريبي
    meters = connections * 0.04
    return r2(meters * 1.2)  # +20% احتياط


# ─────────────────────────────────────────────────────────
#  Pick Connector (حسب التيار)
# ─────────────────────────────────────────────────────────
def pick_connector(max_current_a: float, connectors: list, usage: str = "discharge") -> dict | None:
    """اختيار كونكتور rated_current_a >= التيار المطلوب"""
    candidates = []
    for conn in connectors:
        a = conn.get("attributes_data", {})
        u = a.get("usage", "")
        if u != usage and u != "both":
            continue
        rated = a.get("rated_current_a", 0)
        if rated >= max_current_a:
            candidates.append(conn)

    if not candidates:
        return None

    candidates.sort(key=lambda c: c.get("attributes_data", {}).get("rated_current_a", 999))
    return candidates[0]


# ─────────────────────────────────────────────────────────
#  Main Calculator
# ─────────────────────────────────────────────────────────
def calculate_battery_options(
    target_voltage: float,
    target_capacity_ah: float,
    chemistry: str,
    cells: list,
    bmss: list,
    materials_by_cat: dict,  # {"Nickel Strip": [...], "Cell Bracket": [...], ...}
    target_current_a: float = None,
) -> list:
    """
    الدالة الرئيسية: تعيد قائمة خيارات لكل نوع خلية متاح.
    
    materials_by_cat: dict مفاتيحه أسماء التصنيفات وقيمه قوائم المواد
    """
    options = []

    # فلترة الخلايا حسب الكيمياء
    filtered_cells = [
        c for c in cells
        if c.get("attributes_data", {}).get("chemistry") == chemistry
    ]

    if not filtered_cells:
        return []

    for cell in filtered_cells:
        ca = cell.get("attributes_data", {})
        cell_nominal_v = ca.get("nominal_voltage", 0)
        cell_capacity_mah = ca.get("capacity_mah", 0)
        cell_capacity_ah = cell_capacity_mah / 1000 if cell_capacity_mah else 0
        cell_max_v = ca.get("max_voltage", 0)
        cell_min_v = ca.get("min_voltage", 0)
        cell_cont_c = ca.get("max_continuous_discharge_c", 0)
        cell_pulse_c = ca.get("max_pulse_discharge_c", 0)
        cell_cost = cell.get("unit_cost", 0) or 0
        cell_stock = cell.get("stock_qty", 0) or 0

        if cell_nominal_v <= 0 or cell_capacity_ah <= 0:
            continue

        # ── حساب S و P ──
        s_count = suggest_s_count(target_voltage, cell_nominal_v)
        p_count = ceil(target_capacity_ah / cell_capacity_ah)
        total_cells_needed = s_count * p_count

        # ── مواصفات الباك ──
        pack_nominal_v = r2(s_count * cell_nominal_v)
        pack_charge_v = r2(s_count * cell_max_v)
        pack_cutoff_v = r2(s_count * cell_min_v)
        pack_capacity_ah = r2(p_count * cell_capacity_ah)
        pack_energy_wh = r2(pack_nominal_v * pack_capacity_ah)
        pack_cont_a = r2(p_count * cell_cont_c * cell_capacity_ah)
        pack_pulse_a = r2(p_count * cell_pulse_c * cell_capacity_ah)

        # ── تحديد تيار التطبيق (العامل المحدد للـ BMS والأسلاك) ──
        required_current_a = target_current_a if target_current_a else pack_cont_a
        
        warnings = []

        if required_current_a > pack_cont_a:
            warnings.append(f"⚠️ تيار التطبيق المطلوب ({required_current_a}A) الخ يتجاوز أقصى قدرة تفريغ آمنة للخلايا المجمعة ({pack_cont_a}A)!")

        # ── تحقق مخزون الخلايا ──
        if cell_stock < total_cells_needed:
            warnings.append(f"⚠️ خلايا غير كافية: متاح {cell_stock} من {total_cells_needed}")

        # ── اختيار BMS ──
        # نعتمد على تيار التطبيق المطلوب
        bms = pick_bms(chemistry, s_count, required_current_a, bmss)
        bms_info = None
        bms_cost = 0
        if bms:
            bms_info = {
                "name": bms.get("name", ""),
                "id": bms.get("id"),
                "cost": float(bms.get("unit_cost", 0) or 0),
                "stock_qty": bms.get("stock_qty", 0),
            }
            bms_cost = bms_info["cost"]
            if bms_info["stock_qty"] <= 0:
                warnings.append("⚠️ BMS غير متوفر في المخزون")
        else:
            warnings.append(f"⚠️ لا يوجد BMS مناسب ({s_count}S, {chemistry}, ≥{required_current_a}A)")

        # ── حساب المستلزمات ──
        material_costs = []

        # 1. حلقات عازلة (حلقة واحدة لكل خلية - الموجب فقط)
        rings = materials_by_cat.get("Insulator Rings", [])
        ring = _pick_cheapest_available(rings)
        ring_qty = total_cells_needed
        ring_cost = 0
        if ring:
            ring_cost = float(ring.get("unit_cost", 0) or 0) * ring_qty
            material_costs.append({
                "category": "Insulator Rings",
                "material_id": ring.get("id"),
                "category_id": ring.get("category_id"),
                "attributes_data": ring.get("attributes_data", {}),
                "name": ring.get("name", ""),
                "qty": ring_qty,
                "unit": ring.get("unit_label", "قطعة"),
                "unit_cost": float(ring.get("unit_cost", 0) or 0),
                "total_cost": r2(ring_cost),
            })
            if (ring.get("stock_qty", 0) or 0) < ring_qty:
                warnings.append(f"⚠️ حلقات عازلة غير كافية")
        else:
            warnings.append("⚠️ لا توجد حلقات عازلة في المخزون")

        # 2. براكيت
        brackets = materials_by_cat.get("Cell Bracket", [])
        bracket = _pick_by_cell_size(brackets, ca.get("cell_shape", ""))
        bracket_qty = 0
        bracket_cost = 0
        if bracket:
            cpb = bracket.get("attributes_data", {}).get("cells_per_bracket", 4)
            bracket_qty = ceil(total_cells_needed / cpb) * 2  # أعلى + أسفل
            bracket_cost = float(bracket.get("unit_cost", 0) or 0) * bracket_qty
            material_costs.append({
                "category": "Cell Bracket",
                "material_id": bracket.get("id"),
                "category_id": bracket.get("category_id"),
                "attributes_data": bracket.get("attributes_data", {}),
                "name": bracket.get("name", ""),
                "qty": bracket_qty,
                "unit": bracket.get("unit_label", "قطعة"),
                "unit_cost": float(bracket.get("unit_cost", 0) or 0),
                "total_cost": r2(bracket_cost),
            })
            if (bracket.get("stock_qty", 0) or 0) < bracket_qty:
                warnings.append("⚠️ براكيت غير كافية")

        # 3. نيكل
        nickels = materials_by_cat.get("Nickel Strip", [])
        nickel = _pick_cheapest_available(nickels)
        nickel_meters = calc_nickel_meters(total_cells_needed, s_count)
        nickel_cost = 0
        if nickel:
            nickel_cost = float(nickel.get("unit_cost", 0) or 0) * nickel_meters
            material_costs.append({
                "category": "Nickel Strip",
                "material_id": nickel.get("id"),
                "category_id": nickel.get("category_id"),
                "attributes_data": nickel.get("attributes_data", {}),
                "name": nickel.get("name", ""),
                "qty": nickel_meters,
                "unit": nickel.get("unit_label", "متر"),
                "unit_cost": float(nickel.get("unit_cost", 0) or 0),
                "total_cost": r2(nickel_cost),
            })
            if (nickel.get("stock_qty", 0) or 0) < nickel_meters:
                warnings.append("⚠️ نيكل غير كافي")

        # 4. ورق عازل (تقدير: 0.1م لكل صف توالي)
        papers = materials_by_cat.get("Insulator Paper", [])
        paper = _pick_cheapest_available(papers)
        paper_meters = r2(s_count * 0.1)
        paper_cost = 0
        if paper:
            paper_cost = float(paper.get("unit_cost", 0) or 0) * paper_meters
            material_costs.append({
                "category": "Insulator Paper",
                "material_id": paper.get("id"),
                "category_id": paper.get("category_id"),
                "attributes_data": paper.get("attributes_data", {}),
                "name": paper.get("name", ""),
                "qty": paper_meters,
                "unit": paper.get("unit_label", "متر"),
                "unit_cost": float(paper.get("unit_cost", 0) or 0),
                "total_cost": r2(paper_cost),
            })

        # 5. PVC (تقدير: 0.3م لكل باك)
        pvcs = materials_by_cat.get("PVC Heat Shrink", [])
        pvc = _pick_cheapest_available(pvcs)
        pvc_meters = 0.3
        pvc_cost = 0
        if pvc:
            pvc_cost = float(pvc.get("unit_cost", 0) or 0) * pvc_meters
            material_costs.append({
                "category": "PVC Heat Shrink",
                "material_id": pvc.get("id"),
                "category_id": pvc.get("category_id"),
                "attributes_data": pvc.get("attributes_data", {}),
                "name": pvc.get("name", ""),
                "qty": pvc_meters,
                "unit": pvc.get("unit_label", "متر"),
                "unit_cost": float(pvc.get("unit_cost", 0) or 0),
                "total_cost": r2(pvc_cost),
            })

        # 6. كابل (تقدير: 1م إجمالي - نفس النوع/السعر)
        cables = materials_by_cat.get("Power Cable", [])
        cable = _pick_cable_by_current(cables, required_current_a)
        cable_meters = 1.0  # 0.5م أحمر + 0.5م أسود (نفس السعر)
        cable_cost = 0
        if cable:
            cable_cost = float(cable.get("unit_cost", 0) or 0) * cable_meters
            material_costs.append({
                "category": "Power Cable",
                "material_id": cable.get("id"),
                "category_id": cable.get("category_id"),
                "attributes_data": cable.get("attributes_data", {}),
                "name": cable.get("name", ""),
                "qty": cable_meters,
                "unit": cable.get("unit_label", "متر"),
                "unit_cost": float(cable.get("unit_cost", 0) or 0),
                "total_cost": r2(cable_cost),
            })
            cable_max_a = cable.get("attributes_data", {}).get("max_current_a", 0)
            if cable_max_a < required_current_a:
                warnings.append(f"⚠️ الكابل ({cable_max_a}A) لا يتحمل تيار التطبيق ({required_current_a}A)")
        else:
            warnings.append("⚠️ لا يوجد كابل مناسب في المخزون")

        # 7. كونكتور (زوج discharge + زوج charge)
        connectors = materials_by_cat.get("Connector", [])
        discharge_conn = pick_connector(required_current_a, connectors, "discharge")
        charge_conn = pick_connector(5, connectors, "charge")  # شحن عادي 5A
        
        for label, conn in [("Discharge", discharge_conn), ("Charge", charge_conn)]:
            if conn:
                conn_cost_single = float(conn.get("unit_cost", 0) or 0)
                material_costs.append({
                    "category": "Connector",
                    "material_id": conn.get("id"),
                    "category_id": conn.get("category_id"),
                    "attributes_data": conn.get("attributes_data", {}),
                    "name": f"{conn.get('name', '')} ({label})",
                    "qty": 1,
                    "unit": conn.get("unit_label", "زوج"),
                    "unit_cost": conn_cost_single,
                    "total_cost": r2(conn_cost_single),
                })

        # ── حساب التكلفة الإجمالية ──
        cells_total_cost = r2(float(cell_cost) * total_cells_needed)
        materials_total = sum(m["total_cost"] for m in material_costs)
        total_cost = r2(cells_total_cost + bms_cost + materials_total)

        options.append({
            "cell_name": cell.get("name", ""),
            "cell_id": cell.get("id"),
            "chemistry": chemistry,
            "s_count": s_count,
            "p_count": p_count,
            "total_cells": total_cells_needed,
            "cell_stock": cell_stock,
            "pack_specs": {
                "nominal_voltage": pack_nominal_v,
                "charge_voltage": pack_charge_v,
                "cutoff_voltage": pack_cutoff_v,
                "capacity_ah": pack_capacity_ah,
                "energy_wh": pack_energy_wh,
                "max_continuous_a": pack_cont_a,
                "max_pulse_a": pack_pulse_a,
            },
            "bms": bms_info,
            "materials": [
                {"category": "Cell", "name": cell.get("name", ""), "qty": total_cells_needed,
                 "unit": "قطعة", "unit_cost": float(cell_cost), "total_cost": cells_total_cost},
                {"category": "BMS", "name": bms_info["name"] if bms_info else "—",
                 "qty": 1, "unit": "قطعة", "unit_cost": bms_cost, "total_cost": bms_cost},
                *material_costs,
            ],
            "total_cost": total_cost,
            "warnings": warnings,
            "available": len([w for w in warnings if "⚠️" in w]) == 0,
        })

    # ترتيب حسب التكلفة (الأرخص أولاً)
    options.sort(key=lambda o: o["total_cost"])
    return options


# ─────────────────────────────────────────────────────────
#  Apply Profit
# ─────────────────────────────────────────────────────────
def apply_profit(total_cost: float, profit_type: str, profit_value: float) -> dict:
    """
    profit_type: "percent" أو "amount"
    """
    if profit_type == "percent":
        profit_amount = r2(total_cost * profit_value / 100)
    else:
        profit_amount = r2(profit_value)

    return {
        "total_cost": r2(total_cost),
        "profit_type": profit_type,
        "profit_value": r2(profit_value),
        "profit_amount": profit_amount,
        "final_price": r2(total_cost + profit_amount),
    }


# ─────────────────────────────────────────────────────────
#  Helper functions
# ─────────────────────────────────────────────────────────
def _pick_cheapest_available(items: list) -> dict | None:
    """اختيار أرخص صنف متاح (stock > 0 أولاً، ثم أي شيء)"""
    available = [i for i in items if (i.get("stock_qty", 0) or 0) > 0]
    pool = available if available else items
    if not pool:
        return None
    pool.sort(key=lambda i: float(i.get("unit_cost", 0) or 0))
    return pool[0]


def _pick_by_cell_size(brackets: list, cell_shape: str) -> dict | None:
    """اختيار براكيت مناسب لحجم الخلية"""
    for b in brackets:
        if b.get("attributes_data", {}).get("cell_size") == cell_shape:
            return b
    # fallback: أي براكيت
    return _pick_cheapest_available(brackets)


def _pick_cable_by_current(cables: list, min_current: float) -> dict | None:
    """اختيار كابل يتحمل التيار المطلوب"""
    candidates = []
    for c in cables:
        max_a = c.get("attributes_data", {}).get("max_current_a", 0)
        if max_a >= min_current:
            candidates.append(c)
    
    if not candidates:
        # fallback: أقوى كابل موجود
        if cables:
            cables_sorted = sorted(cables, key=lambda c: c.get("attributes_data", {}).get("max_current_a", 0), reverse=True)
            return cables_sorted[0]
        return None
    
    candidates.sort(key=lambda c: float(c.get("unit_cost", 0) or 0))
    return candidates[0]
