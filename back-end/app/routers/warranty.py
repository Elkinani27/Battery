"""Warranty Router: CRUD for warranty claims."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.users import Worker
from app.models.warranty import WarrantyClaim, WarrantyStatus
from app.utils.activity import log_activity

router = APIRouter()


# ── Schemas ──
class WarrantyCreate(BaseModel):
    order_id: int
    customer_id: int
    reported_issue: str

class WarrantyUpdate(BaseModel):
    status: Optional[str] = None
    diagnosis: Optional[str] = None
    resolution: Optional[str] = None
    is_covered: Optional[bool] = None
    repair_cost: Optional[float] = None


# ── Endpoints ──
@router.get("/")
def list_claims(
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    q = db.query(WarrantyClaim).order_by(WarrantyClaim.claimed_at.desc())
    if status:
        q = q.filter(WarrantyClaim.status == status)
    claims = q.all()
    return [
        {
            "id": c.id, "order_id": c.order_id, "customer_id": c.customer_id,
            "reported_issue": c.reported_issue, "diagnosis": c.diagnosis,
            "resolution": c.resolution, "status": c.status.value if c.status else None,
            "is_covered": c.is_covered, "repair_cost": float(c.repair_cost or 0),
            "claimed_at": c.claimed_at.isoformat() if c.claimed_at else None,
            "resolved_at": c.resolved_at.isoformat() if c.resolved_at else None,
            "customer_name": c.customer.name if c.customer else None,
            "handled_by_name": c.handled_by_worker.name if c.handled_by_worker else None,
        }
        for c in claims
    ]


@router.post("/", status_code=201)
def create_claim(
    data: WarrantyCreate,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    claim = WarrantyClaim(
        order_id=data.order_id,
        customer_id=data.customer_id,
        handled_by=current_user.id,
        reported_issue=data.reported_issue,
        status=WarrantyStatus.open,
        claimed_at=datetime.utcnow(),
    )
    db.add(claim)
    db.flush()
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="warranty", entity_id=claim.id)
    db.commit()
    return {"id": claim.id, "status": "created"}


@router.put("/{claim_id}")
def update_claim(
    claim_id: int,
    data: WarrantyUpdate,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    claim = db.query(WarrantyClaim).filter(WarrantyClaim.id == claim_id).first()
    if not claim:
        raise HTTPException(404, "Claim not found")
    if data.status:
        if data.status not in WarrantyStatus._value2member_map_:
            valid = ", ".join(s.value for s in WarrantyStatus)
            raise HTTPException(status_code=400, detail=f"حالة غير صالحة. القيم المسموحة: {valid}")
        claim.status = data.status
        if data.status == "resolved":
            claim.resolved_at = datetime.utcnow()
    if data.diagnosis is not None:
        claim.diagnosis = data.diagnosis
    if data.resolution is not None:
        claim.resolution = data.resolution
    if data.is_covered is not None:
        claim.is_covered = data.is_covered
    if data.repair_cost is not None:
        claim.repair_cost = data.repair_cost
    log_activity(db=db, worker_id=current_user.id, action="update", entity_type="warranty", entity_id=claim_id, new_value=data.model_dump(exclude_unset=True))
    db.commit()
    return {"id": claim.id, "status": claim.status.value if claim.status else None}
