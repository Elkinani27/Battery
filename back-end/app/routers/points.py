from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import date, datetime
from decimal import Decimal

from app.core.database import get_db
from app.models.points import TaskPointsCatalog, EmployeeTaskLog
from app.schemas.points import (
    TaskPointsCatalogCreate, TaskPointsCatalogUpdate, TaskPointsCatalogResponse,
    EmployeeTaskLogCreate, EmployeeTaskLogUpdate, EmployeeTaskLogResponse
)
from app.core.security import get_current_user, require_role
from app.models.users import Worker, WorkerRole
from app.utils.activity import log_activity

router = APIRouter()

# ── Catalog ─────────────────────────────────────────────────────────────

@router.post("/catalog", response_model=TaskPointsCatalogResponse, status_code=status.HTTP_201_CREATED)
def create_catalog_entry(entry_in: TaskPointsCatalogCreate, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    new_entry = TaskPointsCatalog(
        task_name=entry_in.task_name,
        description=entry_in.description,
        points=entry_in.points,
        unit_label=entry_in.unit_label,
        category=entry_in.category,
        effective_from=entry_in.effective_from,
        created_by=current_user.id
    )
    db.add(new_entry)
    db.commit()
    db.refresh(new_entry)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="points_catalog", entity_id=new_entry.id, new_value={"task_name": new_entry.task_name, "points": float(new_entry.points)})
    db.commit()
    return new_entry

@router.get("/catalog", response_model=List[TaskPointsCatalogResponse])
def get_catalog(active_only: bool = True, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    q = db.query(TaskPointsCatalog)
    if active_only:
        q = q.filter(TaskPointsCatalog.is_active == True)
    return q.all()


# ── Employee Logs ───────────────────────────────────────────────────────

@router.post("/logs", response_model=EmployeeTaskLogResponse, status_code=status.HTTP_201_CREATED)
def log_task(log_in: EmployeeTaskLogCreate, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Log a task done by the current user."""
    catalog = db.query(TaskPointsCatalog).filter(TaskPointsCatalog.id == log_in.catalog_id).first()
    if not catalog:
        raise HTTPException(status_code=404, detail="Catalog entry not found")
    
    if not catalog.is_active:
        raise HTTPException(status_code=400, detail="Cannot log task for inactive catalog entry")

    earned = catalog.points * Decimal(log_in.quantity)

    new_log = EmployeeTaskLog(
        worker_id=current_user.id,
        catalog_id=catalog.id,
        order_id=log_in.order_id,
        quantity=log_in.quantity,
        earned_points=earned,
        notes=log_in.notes,
        logged_date=log_in.logged_date
    )
    db.add(new_log)
    db.commit()
    db.refresh(new_log)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="employee_task_log", entity_id=new_log.id, new_value={"catalog_id": catalog.id, "earned_points": float(earned)})
    db.commit()
    return new_log

@router.get("/logs", response_model=List[EmployeeTaskLogResponse])
def get_task_logs(worker_id: int = None, is_approved: bool = None, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    q = db.query(EmployeeTaskLog)
    if worker_id is not None:
        q = q.filter(EmployeeTaskLog.worker_id == worker_id)
    if is_approved is not None:
        q = q.filter(EmployeeTaskLog.is_approved == is_approved)
    return q.all()

@router.post("/logs/{log_id}/approve", response_model=EmployeeTaskLogResponse)
def approve_task_log(log_id: int, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    """Approve a task log (requires admin role)."""
    log_entry = db.query(EmployeeTaskLog).filter(EmployeeTaskLog.id == log_id).first()
    if not log_entry:
        raise HTTPException(status_code=404, detail="Task log not found")
    
    if log_entry.is_approved:
        raise HTTPException(status_code=400, detail="Log is already approved")
    
    log_entry.is_approved = True
    log_entry.approved_by = current_user.id
    log_entry.approved_at = datetime.utcnow()
    
    db.commit()
    db.refresh(log_entry)
    log_activity(db=db, worker_id=current_user.id, action="approve", entity_type="employee_task_log", entity_id=log_entry.id, new_value={"worker_id": log_entry.worker_id, "earned_points": float(log_entry.earned_points)})
    db.commit()
    return log_entry
