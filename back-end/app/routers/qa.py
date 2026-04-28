"""QA & Testing Router: Cell tests, Pack tests, Scrap logs."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime
from pydantic import BaseModel

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.users import Worker
from app.models.quality import CellTestBatch, PackTestResult, ScrapLog
from app.models.operations import InventoryTxnType
from app.utils.activity import log_activity
from app.utils.inventory_utils import fifo_consume_material

router = APIRouter()


# ── Schemas ──
class CellTestCreate(BaseModel):
    cell_model_id: int
    batch_id: Optional[int] = None
    order_id: Optional[int] = None
    total_tested: int
    avg_capacity_mah: Optional[float] = None
    avg_ir: Optional[float] = None
    min_capacity: Optional[float] = None
    max_capacity: Optional[float] = None
    grade: Optional[str] = None
    notes: Optional[str] = None

class PackTestCreate(BaseModel):
    order_id: int
    measured_voltage: Optional[float] = None
    measured_capacity_ah: Optional[float] = None
    max_temp: Optional[float] = None
    bms_ok: Optional[bool] = None
    balance_ok: Optional[bool] = None
    charge_ok: Optional[bool] = None
    discharge_ok: Optional[bool] = None
    result: str  # pass, fail, conditional
    notes: Optional[str] = None

class ScrapCreate(BaseModel):
    cell_model_id: Optional[int] = None
    material_id: Optional[int] = None
    batch_id: Optional[int] = None
    quantity: float
    reason: str
    loss_value: Optional[float] = None
    notes: Optional[str] = None


# ── Cell Tests ──
@router.get("/cell-tests")
def list_cell_tests(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    tests = db.query(CellTestBatch).order_by(CellTestBatch.tested_at.desc()).limit(100).all()
    return [
        {
            "id": t.id, "cell_model_id": t.cell_model_id, "batch_id": t.batch_id,
            "order_id": t.order_id, "total_tested": t.total_tested,
            "avg_capacity_mah": float(t.avg_capacity_mah) if t.avg_capacity_mah else None,
            "avg_ir": float(t.avg_ir) if t.avg_ir else None,
            "min_capacity": float(t.min_capacity) if t.min_capacity else None,
            "max_capacity": float(t.max_capacity) if t.max_capacity else None,
            "grade": t.grade.value if t.grade else None,
            "notes": t.notes,
            "tested_at": t.tested_at.isoformat() if t.tested_at else None,
            "tested_by_name": t.tested_by_worker.name if t.tested_by_worker else None,
            "cell_model_name": t.cell_model.name if t.cell_model else None,
        }
        for t in tests
    ]


@router.post("/cell-tests", status_code=201)
def create_cell_test(data: CellTestCreate, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    test = CellTestBatch(
        cell_model_id=data.cell_model_id, batch_id=data.batch_id, order_id=data.order_id,
        tested_by=current_user.id, total_tested=data.total_tested,
        avg_capacity_mah=data.avg_capacity_mah, avg_ir=data.avg_ir,
        min_capacity=data.min_capacity, max_capacity=data.max_capacity,
        grade=data.grade, notes=data.notes, tested_at=datetime.utcnow(),
    )
    db.add(test)
    db.flush()
    log_activity(db=db, worker_id=current_user.id, action="cell_test", entity_type="qa", entity_id=test.id)
    db.commit()
    return {"id": test.id, "status": "created"}


# ── Pack Tests ──
@router.get("/pack-tests")
def list_pack_tests(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    tests = db.query(PackTestResult).order_by(PackTestResult.tested_at.desc()).limit(100).all()
    return [
        {
            "id": t.id, "order_id": t.order_id,
            "measured_voltage": float(t.measured_voltage) if t.measured_voltage else None,
            "measured_capacity_ah": float(t.measured_capacity_ah) if t.measured_capacity_ah else None,
            "max_temp": float(t.max_temp) if t.max_temp else None,
            "bms_ok": t.bms_ok, "balance_ok": t.balance_ok,
            "charge_ok": t.charge_ok, "discharge_ok": t.discharge_ok,
            "result": t.result.value if t.result else None,
            "notes": t.notes,
            "tested_at": t.tested_at.isoformat() if t.tested_at else None,
            "tested_by_name": t.tested_by_worker.name if t.tested_by_worker else None,
        }
        for t in tests
    ]


@router.post("/pack-tests", status_code=201)
def create_pack_test(data: PackTestCreate, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    test = PackTestResult(
        order_id=data.order_id, tested_by=current_user.id,
        measured_voltage=data.measured_voltage, measured_capacity_ah=data.measured_capacity_ah,
        max_temp=data.max_temp, bms_ok=data.bms_ok, balance_ok=data.balance_ok,
        charge_ok=data.charge_ok, discharge_ok=data.discharge_ok,
        result=data.result, notes=data.notes, tested_at=datetime.utcnow(),
    )
    db.add(test)
    db.flush()
    log_activity(db=db, worker_id=current_user.id, action="pack_test", entity_type="qa", entity_id=test.id, new_value={"order_id": data.order_id, "result": data.result})
    db.commit()
    return {"id": test.id, "status": "created"}


# ── Scrap Logs ──
@router.get("/scrap")
def list_scrap(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    logs = db.query(ScrapLog).order_by(ScrapLog.created_at.desc()).limit(100).all()
    return [
        {
            "id": l.id, "cell_model_id": l.cell_model_id, "material_id": l.material_id,
            "quantity": float(l.quantity), "reason": l.reason,
            "loss_value": float(l.loss_value) if l.loss_value else None,
            "notes": l.notes,
            "created_at": l.created_at.isoformat() if l.created_at else None,
            "logged_by_name": l.logged_by_worker.name if l.logged_by_worker else None,
            "item_name": (l.cell_model.name if l.cell_model else l.material.name if l.material else "—"),
        }
        for l in logs
    ]


@router.post("/scrap", status_code=201)
def create_scrap(data: ScrapCreate, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    if data.cell_model_id is not None and data.material_id is None:
        raise HTTPException(
            status_code=400,
            detail=(
                "إسقاط الخلايا يتم عبر material_id (تم توحيد الخلايا ضمن جدول الخامات)."
            ),
        )
    log = ScrapLog(
        cell_model_id=data.cell_model_id,
        material_id=data.material_id,
        batch_id=data.batch_id,
        logged_by=current_user.id,
        quantity=data.quantity,
        reason=data.reason,
        loss_value=data.loss_value,
        notes=data.notes,
        created_at=datetime.utcnow(),
    )
    db.add(log)
    db.flush()

    # Drain stock via FIFO so warehouse counter stays consistent.
    if data.material_id is not None and data.quantity and data.quantity > 0:
        from decimal import Decimal as _D
        fifo_consume_material(
            db=db,
            material_id=data.material_id,
            quantity=_D(str(data.quantity)),
            txn_type=InventoryTxnType.stock_out,
            recorded_by=current_user.id,
            ref_type="scrap",
            ref_id=log.id,
            notes=f"Scrap: {data.reason}",
        )

    log_activity(db=db, worker_id=current_user.id, action="scrap", entity_type="qa", entity_id=log.id, new_value={"quantity": data.quantity, "reason": data.reason})
    db.commit()
    return {"id": log.id, "status": "created"}
