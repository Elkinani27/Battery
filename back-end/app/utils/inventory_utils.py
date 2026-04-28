"""Inventory utilities — shared FIFO consumption helper.

Used by inventory transactions, order BOM consumption, and QA scrap flows
so stock and FIFO batches stay consistent regardless of entry point.
"""

from datetime import datetime
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.core_inventory import Material
from app.models.operations import (
    BatchConsumption,
    InventoryBatch,
    InventoryTransaction,
    InventoryTxnType,
)


def fifo_consume_material(
    db: Session,
    material_id: int,
    quantity: Decimal,
    *,
    txn_type: InventoryTxnType,
    recorded_by: int,
    ref_type: str | None = None,
    ref_id: int | None = None,
    notes: str | None = None,
) -> tuple[InventoryTransaction, Decimal]:
    """Drain ``quantity`` of ``material_id`` from oldest batches first.

    Creates an :class:`InventoryTransaction`, decrements ``Material.stock_qty``,
    drains :class:`InventoryBatch` rows in purchase order, and writes
    :class:`BatchConsumption` rows. Returns ``(txn, total_cogs)``.

    Caller is responsible for committing.
    """
    qty = Decimal(str(quantity))
    if qty <= 0:
        raise HTTPException(status_code=400, detail="الكمية يجب أن تكون أكبر من صفر")

    material = db.query(Material).filter(Material.id == material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail=f"الصنف غير موجود (ID: {material_id})")
    if material.stock_qty is None or material.stock_qty < int(qty):
        raise HTTPException(
            status_code=400,
            detail=f"الكمية المطلوبة ({int(qty)}) أكبر من المتاح ({material.stock_qty or 0})",
        )

    txn = InventoryTransaction(
        material_id=material.id,
        recorded_by=recorded_by,
        txn_type=txn_type,
        quantity=qty,
        ref_type=ref_type,
        ref_id=ref_id,
        notes=notes,
        created_at=datetime.utcnow(),
    )
    db.add(txn)
    db.flush()

    material.stock_qty -= int(qty)

    remaining = qty
    total_cogs = Decimal("0")
    batches = (
        db.query(InventoryBatch)
        .filter(
            InventoryBatch.material_id == material.id,
            InventoryBatch.remaining_qty > 0,
        )
        .order_by(InventoryBatch.purchased_at.asc())
        .all()
    )
    for batch in batches:
        if remaining <= 0:
            break
        take = min(batch.remaining_qty, remaining)
        line_cogs = take * batch.unit_cost
        batch.remaining_qty -= take
        remaining -= take
        total_cogs += line_cogs
        db.add(
            BatchConsumption(
                batch_id=batch.id,
                txn_id=txn.id,
                quantity=take,
                unit_cost=batch.unit_cost,
                cogs=line_cogs,
            )
        )

    txn.total_cost = total_cogs
    db.flush()
    return txn, total_cogs
