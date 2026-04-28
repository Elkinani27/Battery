"""Pack Templates Router: CRUD for battery pack design templates with BOM."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.users import Worker
from app.models.design import PackTemplate, BomLine
from app.utils.activity import log_activity

router = APIRouter()


class BomLineData(BaseModel):
    item_type: str  # cell or material
    cell_model_id: Optional[int] = None
    material_id: Optional[int] = None
    quantity: float
    notes: Optional[str] = None

class TemplateCreate(BaseModel):
    name: str
    chemistry_id: int
    series_count: int
    parallel_count: int
    total_cells: int
    nominal_voltage: float
    capacity_ah: float
    capacity_wh: Optional[float] = None
    target_app: Optional[str] = None
    estimated_cost: Optional[float] = None
    suggested_price: Optional[float] = None
    warranty_months: Optional[int] = None
    assembly_notes: Optional[str] = None
    bom_lines: List[BomLineData] = []


@router.get("/")
def list_templates(active_only: bool = True, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    q = db.query(PackTemplate)
    if active_only:
        q = q.filter(PackTemplate.is_active == True)
    templates = q.order_by(PackTemplate.name).all()
    return [
        {
            "id": t.id, "name": t.name, "series_count": t.series_count,
            "parallel_count": t.parallel_count, "total_cells": t.total_cells,
            "nominal_voltage": float(t.nominal_voltage), "capacity_ah": float(t.capacity_ah),
            "capacity_wh": float(t.capacity_wh) if t.capacity_wh else None,
            "target_app": t.target_app,
            "estimated_cost": float(t.estimated_cost) if t.estimated_cost else None,
            "suggested_price": float(t.suggested_price) if t.suggested_price else None,
            "warranty_months": t.warranty_months,
            "assembly_notes": t.assembly_notes,
            "chemistry_name": t.chemistry.name if t.chemistry else None,
            "bom_count": len(t.bom_lines),
        }
        for t in templates
    ]


@router.get("/{template_id}")
def get_template(template_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    t = db.query(PackTemplate).filter(PackTemplate.id == template_id).first()
    if not t:
        raise HTTPException(404, "Template not found")
    return {
        "id": t.id, "name": t.name, "series_count": t.series_count,
        "parallel_count": t.parallel_count, "total_cells": t.total_cells,
        "nominal_voltage": float(t.nominal_voltage), "capacity_ah": float(t.capacity_ah),
        "target_app": t.target_app,
        "estimated_cost": float(t.estimated_cost) if t.estimated_cost else None,
        "suggested_price": float(t.suggested_price) if t.suggested_price else None,
        "assembly_notes": t.assembly_notes,
        "bom_lines": [
            {
                "id": b.id, "item_type": b.item_type.value,
                "cell_model_id": b.cell_model_id, "material_id": b.material_id,
                "quantity": float(b.quantity), "notes": b.notes,
                "item_name": (b.cell_model.name if b.cell_model else b.material.name if b.material else "—"),
            }
            for b in t.bom_lines
        ],
    }


@router.post("/", status_code=201)
def create_template(data: TemplateCreate, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    t = PackTemplate(
        name=data.name, chemistry_id=data.chemistry_id,
        series_count=data.series_count, parallel_count=data.parallel_count,
        total_cells=data.total_cells, nominal_voltage=data.nominal_voltage,
        capacity_ah=data.capacity_ah, capacity_wh=data.capacity_wh,
        target_app=data.target_app, estimated_cost=data.estimated_cost,
        suggested_price=data.suggested_price, warranty_months=data.warranty_months,
        assembly_notes=data.assembly_notes,
    )
    db.add(t)
    db.flush()
    for line in data.bom_lines:
        # Cells are now Materials (category=Cell) — BOM should use
        # item_type='material' + material_id. We still accept the legacy
        # item_type='cell' shape for backward compat with old payloads.
        db.add(BomLine(
            template_id=t.id, item_type=line.item_type,
            cell_model_id=line.cell_model_id, material_id=line.material_id,
            quantity=line.quantity, notes=line.notes,
        ))
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="template", entity_id=t.id, new_value={"name": data.name})
    db.commit()
    db.refresh(t)
    return {"id": t.id, "status": "created"}


@router.delete("/{template_id}")
def deactivate_template(template_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    t = db.query(PackTemplate).filter(PackTemplate.id == template_id).first()
    if not t:
        raise HTTPException(404, "Template not found")
    t.is_active = False
    log_activity(db=db, worker_id=current_user.id, action="delete", entity_type="template", entity_id=template_id)
    db.commit()
    return {"status": "deactivated"}
