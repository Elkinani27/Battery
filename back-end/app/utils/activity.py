from sqlalchemy.orm import Session
from datetime import datetime
import json
from app.models.users import ActivityLog

def log_activity(
    db: Session,
    worker_id: int,
    action: str, # "create", "update", "delete", "approve", "reject", "login"
    entity_type: str,
    entity_id: int = None,
    old_value: dict = None,
    new_value: dict = None,
):
    """Helper to record an activity log entry."""
    
    # Ensure values are serializable
    old_val_str = json.dumps(old_value, default=str) if old_value else None
    new_val_str = json.dumps(new_value, default=str) if new_value else None

    log_entry = ActivityLog(
        worker_id=worker_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        old_value=old_val_str,
        new_value=new_val_str,
        created_at=datetime.utcnow()
    )
    
    db.add(log_entry)
    # We do not commit here so it runs in the same transaction as the caller
