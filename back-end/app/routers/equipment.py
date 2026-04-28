"""Equipment Log Router: CRUD for equipment maintenance records."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from datetime import date, datetime
from pydantic import BaseModel

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.users import Worker
from app.models.operations import EquipmentLog, EquipmentLogType
from app.utils.activity import log_activity

router = APIRouter()


class EquipmentLogCreate(BaseModel):
    equipment_name: str
    log_type: str  # maintenance, repair, calibration, replacement
    description: Optional[str] = None
    cost: Optional[float] = None
    log_date: Optional[str] = None
    next_due: Optional[str] = None


@router.get("/")
def list_logs(
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    logs = db.query(EquipmentLog).order_by(EquipmentLog.log_date.desc()).all()
    return [
        {
            "id": l.id, "equipment_name": l.equipment_name,
            "log_type": l.log_type.value if l.log_type else None,
            "description": l.description, "cost": float(l.cost or 0),
            "log_date": l.log_date.isoformat() if l.log_date else None,
            "next_due": l.next_due.isoformat() if l.next_due else None,
            "done_by_name": l.done_by_worker.name if l.done_by_worker else None,
        }
        for l in logs
    ]


@router.post("/", status_code=201)
def create_log(
    data: EquipmentLogCreate,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    if data.log_type not in EquipmentLogType._value2member_map_:
        valid = ", ".join(t.value for t in EquipmentLogType)
        raise HTTPException(status_code=400, detail=f"نوع السجل غير صالح. القيم المسموحة: {valid}")
    log = EquipmentLog(
        equipment_name=data.equipment_name,
        log_type=data.log_type,
        description=data.description,
        cost=data.cost,
        done_by=current_user.id,
        log_date=date.fromisoformat(data.log_date) if data.log_date else date.today(),
        next_due=date.fromisoformat(data.next_due) if data.next_due else None,
    )
    db.add(log)
    db.flush()
    log_activity(
        db=db, worker_id=current_user.id, action="create",
        entity_type="equipment", entity_id=log.id,
        new_value={"equipment_name": data.equipment_name, "log_type": data.log_type},
    )
    db.commit()
    db.refresh(log)
    return {"id": log.id, "status": "created"}
