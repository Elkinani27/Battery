"""Tasks Router: Kanban Board CRUD."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.users import Worker
from app.models.tasks import Task, TaskStatus
from app.schemas.tasks import TaskCreate, TaskUpdate, TaskResponse
from app.utils.activity import log_activity

router = APIRouter()


@router.get("/", response_model=List[TaskResponse])
def list_tasks(
    status_filter: str = None,
    assigned_to: int = None,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    q = db.query(Task)
    if status_filter:
        q = q.filter(Task.status == status_filter)
    if assigned_to:
        q = q.filter(Task.assigned_to == assigned_to)
    return q.order_by(Task.created_at.desc()).all()


@router.post("/", response_model=TaskResponse, status_code=201)
def create_task(
    data: TaskCreate,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    task = Task(
        **data.model_dump(),
        created_by=current_user.id,
    )
    db.add(task)
    db.flush()
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="task", entity_id=task.id, new_value={"title": data.title if hasattr(data, 'title') else str(task.id)})
    db.commit()
    db.refresh(task)
    return task


@router.put("/{task_id}", response_model=TaskResponse)
def update_task(task_id: int, data: TaskUpdate, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="المهمة غير موجودة")

    update_data = data.model_dump(exclude_unset=True)

    # Stamp completed_at when transitioning into done; only clear it when
    # going back to active states (todo / in_progress). Cancelled tasks
    # keep their previous timestamp for audit purposes.
    new_status = update_data.get("status")
    if new_status == "done" and not task.completed_at:
        update_data["completed_at"] = datetime.utcnow()
    elif new_status in ("todo", "in_progress"):
        update_data["completed_at"] = None

    for k, v in update_data.items():
        setattr(task, k, v)
    log_activity(db=db, worker_id=current_user.id, action="update", entity_type="task", entity_id=task.id, new_value=update_data)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="المهمة غير موجودة")
    log_activity(db=db, worker_id=current_user.id, action="delete", entity_type="task", entity_id=task.id, old_value={"id": task.id})
    db.delete(task)
    db.commit()
    return {"message": "تم حذف المهمة"}
