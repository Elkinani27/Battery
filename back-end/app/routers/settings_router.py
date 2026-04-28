"""Settings Router: Workers, App Settings, Repair Presets."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from app.core.database import get_db
from app.core.security import get_current_user, hash_password, require_role
from app.models.users import Worker, WorkerRole
from app.models.settings import AppSettings, RepairPreset
from app.schemas.settings import (
    WorkerCreate, WorkerUpdate, WorkerResponse, PasswordReset,
    AppSettingResponse, AppSettingUpdate,
    RepairPresetCreate, RepairPresetResponse,
)
from app.utils.activity import log_activity

router = APIRouter()


# ══════════════════════════════════════════════════════════
#  Workers (System Users)
# ══════════════════════════════════════════════════════════
@router.get("/workers", response_model=List[WorkerResponse])
def list_workers(db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    return db.query(Worker).order_by(Worker.id).all()


@router.post("/workers", response_model=WorkerResponse, status_code=201)
def create_worker(
    data: WorkerCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    existing = db.query(Worker).filter(Worker.username == data.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="اسم المستخدم مسجل بالفعل")
    worker = Worker(
        name=data.name,
        username=data.username,
        pin_code=hash_password(data.pin_code),
        role=data.role,
        partner_id=data.partner_id,
    )
    db.add(worker)
    db.flush()
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="worker", entity_id=worker.id, new_value={"name": worker.name, "username": worker.username, "role": data.role.value if hasattr(data.role, 'value') else str(data.role)})
    db.commit()
    db.refresh(worker)
    return worker


@router.put("/workers/{worker_id}", response_model=WorkerResponse)
def update_worker(
    worker_id: int,
    data: WorkerUpdate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    worker = db.query(Worker).filter(Worker.id == worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")

    payload = data.model_dump(exclude_unset=True)
    # Block admins from accidentally demoting themselves out of admin.
    if (
        worker.id == current_user.id
        and "role" in payload
        and payload["role"] != worker.role
    ):
        raise HTTPException(
            status_code=400,
            detail="لا يمكنك تغيير دورك بنفسك — اطلب من مسؤول آخر تنفيذ ذلك",
        )

    for k, v in payload.items():
        setattr(worker, k, v)
    log_activity(db=db, worker_id=current_user.id, action="update", entity_type="worker", entity_id=worker.id, new_value=payload)
    db.commit()
    db.refresh(worker)
    return worker


@router.put("/workers/{worker_id}/password")
def reset_worker_password(
    worker_id: int,
    data: PasswordReset,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    worker = db.query(Worker).filter(Worker.id == worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    worker.pin_code = hash_password(data.new_pin_code)
    log_activity(db=db, worker_id=current_user.id, action="password_reset", entity_type="worker", entity_id=worker_id, new_value={"target_user": worker.name})
    db.commit()
    return {"message": "تم تغيير كلمة المرور بنجاح"}


@router.delete("/workers/{worker_id}")
def delete_worker(
    worker_id: int,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """Soft-delete a worker by deactivating their account."""
    worker = db.query(Worker).filter(Worker.id == worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="المستخدم غير موجود")
    if worker.id == current_user.id:
        raise HTTPException(status_code=400, detail="لا يمكنك حذف حسابك الخاص")
    worker.is_active = False
    log_activity(db=db, worker_id=current_user.id, action="delete", entity_type="worker", entity_id=worker_id, old_value={"name": worker.name, "username": worker.username})
    db.commit()
    return {"message": f"تم تعطيل حساب {worker.name} بنجاح"}


# ══════════════════════════════════════════════════════════
#  App Settings
# ══════════════════════════════════════════════════════════
@router.get("/app", response_model=List[AppSettingResponse])
def list_app_settings(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    return db.query(AppSettings).all()


@router.put("/app/{key}")
def update_app_setting(
    key: str, data: AppSettingUpdate,
    db: Session = Depends(get_db),
    current_user: Worker = require_role(WorkerRole.admin),
):
    setting = db.query(AppSettings).filter(AppSettings.key == key).first()
    if not setting:
        # Create if not exists
        setting = AppSettings(key=key, value=data.value, updated_by=current_user.id, updated_at=datetime.utcnow())
        db.add(setting)
    else:
        setting.value = data.value
        setting.updated_by = current_user.id
        setting.updated_at = datetime.utcnow()
    log_activity(db=db, worker_id=current_user.id, action="update", entity_type="app_setting", new_value={"key": key, "value": data.value})
    db.commit()
    return {"message": "تم حفظ الإعداد"}


# ══════════════════════════════════════════════════════════
#  Repair Presets
# ══════════════════════════════════════════════════════════
@router.get("/repair-presets", response_model=List[RepairPresetResponse])
def list_repair_presets(active_only: bool = True, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    q = db.query(RepairPreset)
    if active_only:
        q = q.filter(RepairPreset.is_active == True)
    return q.all()


@router.post("/repair-presets", response_model=RepairPresetResponse, status_code=201)
def create_repair_preset(data: RepairPresetCreate, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    preset = RepairPreset(**data.model_dump())
    db.add(preset)
    db.commit()
    db.refresh(preset)
    return preset


@router.put("/repair-presets/{preset_id}", response_model=RepairPresetResponse)
def update_repair_preset(preset_id: int, data: RepairPresetCreate, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    preset = db.query(RepairPreset).filter(RepairPreset.id == preset_id).first()
    if not preset:
        raise HTTPException(status_code=404, detail="القالب غير موجود")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(preset, k, v)
    db.commit()
    db.refresh(preset)
    return preset


@router.delete("/repair-presets/{preset_id}")
def delete_repair_preset(preset_id: int, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    preset = db.query(RepairPreset).filter(RepairPreset.id == preset_id).first()
    if not preset:
        raise HTTPException(status_code=404, detail="القالب غير موجود")
    preset.is_active = False
    db.commit()
    return {"message": "تم تعطيل القالب"}
