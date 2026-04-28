"""Inventory Router: Cells, Materials, Categories, Units, Transactions, Chemistry."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, date
from decimal import Decimal

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.models.users import Worker, WorkerRole
from app.models.core_inventory import (
    ChemistryType, CellModel, MaterialCategory, MeasurementUnit, Material, PriceHistory
)
from app.models.operations import InventoryTransaction, InventoryBatch, BatchConsumption
from app.schemas.inventory import (
    ChemistryResponse,
    CellModelCreate, CellModelUpdate, CellModelResponse,
    CategoryBase, CategoryResponse,
    UnitBase, UnitResponse,
    MaterialCreate, MaterialUpdate, MaterialResponse,
    InventoryTxnCreate, InventoryTxnResponse,
    BatchResponse,
)
from app.utils.financial_utils import (
    record_cash_out, record_supplier_debit, get_supplier_balance,
)
from app.utils.activity import log_activity

router = APIRouter()


# ══════════════════════════════════════════════════════════
#  Chemistry Types
# ══════════════════════════════════════════════════════════
@router.get("/chemistry", response_model=List[ChemistryResponse])
def list_chemistry(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    return db.query(ChemistryType).all()


# ══════════════════════════════════════════════════════════
#  Categories
# ══════════════════════════════════════════════════════════
@router.get("/categories", response_model=List[CategoryResponse])
def list_categories(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    return db.query(MaterialCategory).all()


@router.post("/categories", response_model=CategoryResponse, status_code=201)
def create_category(data: CategoryBase, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    cat = MaterialCategory(**data.model_dump())
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.put("/categories/{cat_id}", response_model=CategoryResponse)
def update_category(cat_id: int, data: CategoryBase, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    cat = db.query(MaterialCategory).filter(MaterialCategory.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="التصنيف غير موجود")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(cat, k, v)
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/categories/{cat_id}")
def delete_category(cat_id: int, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    cat = db.query(MaterialCategory).filter(MaterialCategory.id == cat_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="التصنيف غير موجود")
    if cat.materials:
        raise HTTPException(status_code=400, detail="لا يمكن حذف تصنيف يحتوي على أصناف")
    db.delete(cat)
    db.commit()
    return {"message": "تم حذف التصنيف"}


# ══════════════════════════════════════════════════════════
#  Measurement Units
# ══════════════════════════════════════════════════════════
@router.get("/units", response_model=List[UnitResponse])
def list_units(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    return db.query(MeasurementUnit).all()


@router.post("/units", response_model=UnitResponse, status_code=201)
def create_unit(data: UnitBase, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    existing = db.query(MeasurementUnit).filter(MeasurementUnit.name == data.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="هذه الوحدة موجودة بالفعل")
    unit = MeasurementUnit(**data.model_dump())
    db.add(unit)
    db.commit()
    db.refresh(unit)
    return unit


@router.delete("/units/{unit_id}")
def delete_unit(unit_id: int, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    unit = db.query(MeasurementUnit).filter(MeasurementUnit.id == unit_id).first()
    if not unit:
        raise HTTPException(status_code=404, detail="الوحدة غير موجودة")
    if unit.materials:
        raise HTTPException(status_code=400, detail="لا يمكن حذف وحدة مستخدمة في أصناف")
    db.delete(unit)
    db.commit()
    return {"message": "تم حذف الوحدة"}


# ══════════════════════════════════════════════════════════
#  Cell Models
# ══════════════════════════════════════════════════════════
@router.get("/cells", response_model=List[CellModelResponse])
def list_cells(active_only: bool = True, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    q = db.query(CellModel)
    if active_only:
        q = q.filter(CellModel.is_active == True)
    return q.all()


@router.post("/cells", response_model=CellModelResponse, status_code=201)
def create_cell(data: CellModelCreate, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    cell = CellModel(**data.model_dump())
    db.add(cell)
    db.flush()
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="cell_model", entity_id=cell.id, new_value={"name": cell.name})
    db.commit()
    db.refresh(cell)
    return cell


@router.get("/cells/{cell_id}", response_model=CellModelResponse)
def get_cell(cell_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    cell = db.query(CellModel).filter(CellModel.id == cell_id).first()
    if not cell:
        raise HTTPException(status_code=404, detail="الخلية غير موجودة")
    return cell


@router.put("/cells/{cell_id}", response_model=CellModelResponse)
def update_cell(cell_id: int, data: CellModelUpdate, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    cell = db.query(CellModel).filter(CellModel.id == cell_id).first()
    if not cell:
        raise HTTPException(status_code=404, detail="الخلية غير موجودة")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(cell, k, v)
    db.commit()
    db.refresh(cell)
    return cell


# ══════════════════════════════════════════════════════════
#  Materials
# ══════════════════════════════════════════════════════════
@router.get("/materials", response_model=List[MaterialResponse])
def list_materials(active_only: bool = True, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    q = db.query(Material)
    if active_only:
        q = q.filter(Material.is_active == True)
    return q.all()


@router.post("/materials", response_model=MaterialResponse, status_code=201)
def create_material(data: MaterialCreate, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    mat = Material(**data.model_dump())
    db.add(mat)
    db.flush()
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="material", entity_id=mat.id, new_value={"name": mat.name})
    db.commit()
    db.refresh(mat)
    return mat


@router.get("/materials/{mat_id}", response_model=MaterialResponse)
def get_material(mat_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    mat = db.query(Material).filter(Material.id == mat_id).first()
    if not mat:
        raise HTTPException(status_code=404, detail="المادة غير موجودة")
    return mat


@router.put("/materials/{mat_id}", response_model=MaterialResponse)
def update_material(mat_id: int, data: MaterialUpdate, db: Session = Depends(get_db), current_user=require_role(WorkerRole.admin)):
    mat = db.query(Material).filter(Material.id == mat_id).first()
    if not mat:
        raise HTTPException(status_code=404, detail="المادة غير موجودة")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(mat, k, v)
    db.commit()
    db.refresh(mat)
    return mat


# ══════════════════════════════════════════════════════════
#  Inventory Transactions
# ══════════════════════════════════════════════════════════
@router.get("/transactions", response_model=List[InventoryTxnResponse])
def list_transactions(
    skip: int = 0, limit: int = 50,
    cell_model_id: int = None,
    material_id: int = None,
    txn_type: str = None,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    q = db.query(InventoryTransaction)
    if cell_model_id is not None:
        q = q.filter(InventoryTransaction.cell_model_id == cell_model_id)
    if material_id is not None:
        q = q.filter(InventoryTransaction.material_id == material_id)
    if txn_type is not None:
        q = q.filter(InventoryTransaction.txn_type == txn_type)
    return q.order_by(InventoryTransaction.created_at.desc()).offset(skip).limit(limit).all()


@router.post("/transactions", response_model=InventoryTxnResponse, status_code=201)
def create_transaction(
    data: InventoryTxnCreate,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    """
    Transaction-Type Driven Inventory + Finance + FIFO Batch Integration.

    purchase/stock_in/opening_balance → ↑ stock, create batch
    stock_out/consume               → ↓ stock, FIFO batch deduction + COGS
    adjustment (positive)            → ↑ stock, create batch
    customer_return                  → ↑ stock, create batch
    """
    qty = Decimal(str(data.quantity))
    new_cost = Decimal(str(data.unit_cost)) if data.unit_cost is not None else Decimal(0)
    total_new_cost = qty * new_cost

    # ── Resolve the inventory item (unified: every item is a Material row) ──
    # cell_model_id is no longer accepted on writes — cells are Materials with
    # category=Cell, and material/cell IDs live in different tables. We reject
    # cell_model_id explicitly to avoid silently posting to a wrong row.
    if not data.material_id:
        if data.cell_model_id is not None:
            raise HTTPException(
                status_code=400,
                detail=(
                    "حركة مخزون: يجب إرسال material_id بدلاً من cell_model_id "
                    "(الخلايا أصبحت ضمن جدول الخامات الموحد)"
                ),
            )
        raise HTTPException(status_code=400, detail="يجب تحديد المادة")

    item = db.query(Material).filter(Material.id == data.material_id).first()
    if not item:
        raise HTTPException(status_code=404, detail=f"الصنف غير موجود (ID: {data.material_id})")

    # ── Create inventory transaction record ────────────
    txn = InventoryTransaction(
        material_id=item.id,
        recorded_by=current_user.id,
        txn_type=data.txn_type,
        quantity=qty,
        unit_cost=new_cost if new_cost > 0 else None,
        total_cost=total_new_cost if total_new_cost > 0 else None,
        ref_type=data.ref_type,
        ref_id=data.ref_id,
        invoice_number=data.invoice_number,
        supplier_id=data.supplier_id,
        notes=data.notes,
        created_at=datetime.utcnow(),
    )
    db.add(txn)

    # ── Stock & Cost & FIFO Batch Logic ────────────────
    if data.txn_type in ("purchase", "stock_in", "opening_balance"):
        old_unit_cost = Decimal(str(item.unit_cost)) if item.unit_cost else Decimal(0)

        if new_cost > 0 and new_cost != old_unit_cost:
            history = PriceHistory(
                entity_type="material",
                entity_id=item.id,
                old_price=old_unit_cost,
                new_price=new_cost,
                change_reason=f"تحديث تلقائي: شراء بسعر {new_cost} ج (كان {old_unit_cost} ج)",
                changed_by=current_user.id,
                changed_at=datetime.utcnow(),
            )
            db.add(history)
            item.unit_cost = new_cost

        item.stock_qty += int(qty)

        # ── Create FIFO Batch ─────────────────────────
        db.flush()  # get txn.id
        batch = InventoryBatch(
            material_id=item.id,
            purchase_txn_id=txn.id,
            purchased_qty=qty,
            remaining_qty=qty,
            unit_cost=new_cost,
            purchased_at=datetime.utcnow(),
        )
        db.add(batch)

    elif data.txn_type in ("stock_out", "consume"):
        if item.stock_qty < int(qty):
            raise HTTPException(
                status_code=400,
                detail=f"الكمية المطلوبة ({int(qty)}) أكبر من المتاح ({item.stock_qty})"
            )
        item.stock_qty -= int(qty)

        # ── FIFO Batch Deduction ──────────────────────
        db.flush()  # get txn.id
        remaining_to_consume = qty
        total_cogs = Decimal(0)

        batch_q = db.query(InventoryBatch).filter(
            InventoryBatch.remaining_qty > 0,
            InventoryBatch.material_id == item.id,
        )
        batches = batch_q.order_by(InventoryBatch.purchased_at.asc()).all()

        for batch in batches:
            if remaining_to_consume <= 0:
                break
            take = min(batch.remaining_qty, remaining_to_consume)
            cogs_line = take * batch.unit_cost

            batch.remaining_qty -= take
            remaining_to_consume -= take
            total_cogs += cogs_line

            consumption = BatchConsumption(
                batch_id=batch.id,
                txn_id=txn.id,
                quantity=take,
                unit_cost=batch.unit_cost,
                cogs=cogs_line,
            )
            db.add(consumption)

        # Update transaction with actual COGS
        txn.total_cost = total_cogs

    elif data.txn_type == "customer_return":
        item.stock_qty += int(qty)
        # Create batch for returned stock (unified: material_id only)
        db.flush()
        batch = InventoryBatch(
            material_id=item.id,
            purchase_txn_id=txn.id,
            purchased_qty=qty,
            remaining_qty=qty,
            unit_cost=new_cost,
            purchased_at=datetime.utcnow(),
        )
        db.add(batch)

    elif data.txn_type == "adjustment":
        item.stock_qty += int(qty)
        if qty > 0:
            db.flush()
            batch = InventoryBatch(
                material_id=item.id,
                purchase_txn_id=txn.id,
                purchased_qty=qty,
                remaining_qty=qty,
                unit_cost=new_cost,
                purchased_at=datetime.utcnow(),
            )
            db.add(batch)

    # ── Financial Integration (purchase only) ──────────
    if data.txn_type == "purchase" and total_new_cost > 0:
        paid_amount = Decimal(str(data.paid_amount)) if data.paid_amount else Decimal(0)
        remaining = total_new_cost - paid_amount

        if paid_amount > 0:
            cash_txn = record_cash_out(
                db=db,
                amount=paid_amount,
                method=data.payment_method or "cash",
                category="inventory_purchase",
                recorded_by=current_user.id,
                ref_type="inventory_txn",
                description=f"شراء بضاعة: {item.name} ({int(qty)} وحدة × {new_cost} ج)",
            )
            txn.cash_txn_id = cash_txn.id

        if remaining > 0:
            if not data.supplier_id:
                raise HTTPException(
                    status_code=400,
                    detail="يجب تحديد المورد عند وجود مبلغ آجل (متبقي غير مدفوع)"
                )
            db.flush()
            record_supplier_debit(
                db=db,
                supplier_id=data.supplier_id,
                amount=remaining,
                recorded_by=current_user.id,
                ref_type="inventory_purchase",
                ref_id=txn.id,
                notes=f"شراء آجل: {item.name} ({int(qty)} × {new_cost} ج) — المتبقي {remaining} ج",
            )

    log_activity(db=db, worker_id=current_user.id, action=data.txn_type, entity_type="inventory", entity_id=txn.id, new_value={"item": item.name, "quantity": int(qty), "txn_type": data.txn_type})
    db.commit()
    db.refresh(txn)
    return txn


# ══════════════════════════════════════════════════════════
#  FIFO Batches
# ══════════════════════════════════════════════════════════
@router.get("/batches", response_model=List[BatchResponse])
def list_batches(
    cell_model_id: int = None,
    material_id: int = None,
    active_only: bool = True,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    """List FIFO batches for an item. active_only=true shows only batches with remaining stock."""
    q = db.query(InventoryBatch)
    if cell_model_id:
        q = q.filter(InventoryBatch.cell_model_id == cell_model_id)
    if material_id:
        q = q.filter(InventoryBatch.material_id == material_id)
    if active_only:
        q = q.filter(InventoryBatch.remaining_qty > 0)
    return q.order_by(InventoryBatch.purchased_at.asc()).all()

