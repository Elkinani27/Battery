"""Activity Router: Retrieve activity logs for entities."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
import json

from app.core.database import get_db
from app.models.users import ActivityLog, Worker
from app.core.security import get_current_user, require_role
from app.models.users import WorkerRole

router = APIRouter()

class ActivityLogResponse(BaseModel):
    id: int
    worker_name: str
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    old_value: Optional[dict] = None
    new_value: Optional[dict] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

@router.get("/", response_model=List[ActivityLogResponse])
def get_activity_logs(
    entity_type: str = None,
    entity_id: int = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin)
):
    """Get activity history globally or for a specific entity."""
    q = db.query(ActivityLog)
    if entity_type:
        q = q.filter(ActivityLog.entity_type == entity_type)
    if entity_id:
        q = q.filter(ActivityLog.entity_id == entity_id)
        
    logs = q.order_by(ActivityLog.created_at.desc()).offset(skip).limit(limit).all()
    
    result = []
    for log in logs:
        worker = db.query(Worker).filter(Worker.id == log.worker_id).first()
        
        old_val = None
        new_val = None
        try:
            old_val = json.loads(log.old_value) if log.old_value else None
            new_val = json.loads(log.new_value) if log.new_value else None
        except Exception:
            pass
            
        result.append({
            "id": log.id,
            "worker_name": worker.name if worker else "Unknown",
            "action": log.action.value if hasattr(log.action, 'value') else log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "old_value": old_val,
            "new_value": new_val,
            "created_at": log.created_at
        })
        
    return result
