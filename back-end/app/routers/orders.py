"""Orders Router: CRUD + Status Workflow + Payments + Material Consumption."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from typing import List
from datetime import datetime
from decimal import Decimal

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.users import Worker
from app.models.orders import WorkshopOrder, OrderStatus, PaymentStatus, OrderCellUsage, OrderMaterialUsage
from app.models.payments import Payment, PaymentType
from app.models.customers import Customer
# Material is the unified inventory item table (cells are now Materials with category=Cell).
# CellModel/OrderCellUsage are read-only legacy tables retained for historical BOM display.
from app.models.core_inventory import CellModel, Material  # noqa: F401  (CellModel used via OrderCellUsage relationship for legacy reads)
from app.models.operations import InventoryTxnType
from app.schemas.orders import (
    OrderCreate, OrderUpdate, OrderResponse, OrderListResponse,
    OrderPaymentCreate, OrderPaymentResponse,
    OrderConsumeRequest,
)
from app.utils.financial_utils import record_cash_in
from app.utils.activity import log_activity
from app.utils.inventory_utils import fifo_consume_material
from sqlalchemy import text as sa_text

router = APIRouter()


def _generate_serial(db: Session) -> str:
    """Generate next serial number like ``BW-2025-0048`` atomically.

    Uses a Postgres advisory lock keyed on the year so concurrent
    ``POST /orders`` calls cannot mint duplicate serials.
    """
    year = datetime.utcnow().year
    try:
        db.execute(sa_text("SELECT pg_advisory_xact_lock(:k)").bindparams(k=year))
    except Exception:
        # Non-Postgres dialects: fall back to simple read; rely on unique index.
        pass
    last_order = (
        db.query(WorkshopOrder)
        .filter(WorkshopOrder.serial_number.like(f"BW-{year}-%"))
        .order_by(WorkshopOrder.id.desc())
        .first()
    )
    next_num = 1
    if last_order and last_order.serial_number:
        try:
            next_num = int(last_order.serial_number.split("-")[-1]) + 1
        except ValueError:
            pass
    return f"BW-{year}-{next_num:04d}"


@router.get("/", response_model=List[OrderListResponse])
def list_orders(
    skip: int = 0, limit: int = 50,
    status_filter: str = None,
    customer_id: int = None,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    q = db.query(WorkshopOrder).options(joinedload(WorkshopOrder.customer))
    if status_filter:
        q = q.filter(WorkshopOrder.status == status_filter)
    if customer_id:
        q = q.filter(WorkshopOrder.customer_id == customer_id)
    orders = q.order_by(WorkshopOrder.id.desc()).offset(skip).limit(limit).all()

    results = []
    for o in orders:
        results.append(OrderListResponse(
            id=o.id,
            serial_number=o.serial_number,
            customer_name=o.customer.name if o.customer else None,
            order_type=o.order_type or "",
            status=o.status.value if o.status else "",
            priority=o.priority.value if o.priority else "normal",
            selling_price=o.selling_price,
            payment_status=o.payment_status.value if o.payment_status else "unpaid",
            due_date=o.due_date,
            created_at=o.created_at,
        ))
    return results


@router.post("/", response_model=OrderResponse, status_code=201)
def create_order(
    data: OrderCreate,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    order = WorkshopOrder(
        **data.model_dump(),
        serial_number=_generate_serial(db),
        created_by=current_user.id,
    )
    db.add(order)
    db.flush()
    log_activity(
        db=db,
        worker_id=current_user.id,
        action="create",
        entity_type="order",
        entity_id=order.id,
        new_value={"serial_number": order.serial_number, "order_type": order.order_type}
    )
    db.commit()
    db.refresh(order)
    return order


@router.get("/{order_id}", response_model=OrderResponse)
def get_order(order_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    order = db.query(WorkshopOrder).filter(WorkshopOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="الطلب غير موجود")
    return order


@router.put("/{order_id}", response_model=OrderResponse)
def update_order(
    order_id: int, 
    data: OrderUpdate, 
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    order = db.query(WorkshopOrder).filter(WorkshopOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="الطلب غير موجود")

    update_data = data.model_dump(exclude_unset=True)

    # ── Business Logic Guards ──────────────────────────
    new_status = update_data.get("status")
    if new_status:
        # Guard 0: Cancelled orders are immutable — no status changes allowed
        if order.status == OrderStatus.cancelled:
            raise HTTPException(
                status_code=400,
                detail="لا يمكن تعديل حالة طلب ملغي"
            )

        # Guard 1: pending_deposit → in_progress requires payment + selling price
        if new_status == "in_progress" and order.status == OrderStatus.pending_deposit:
            if order.payment_status == PaymentStatus.unpaid:
                raise HTTPException(
                    status_code=400,
                    detail="لا يمكن بدء العمل قبل دفع العربون — سجّل دفعة أولاً"
                )
            if not order.selling_price or order.selling_price <= 0:
                raise HTTPException(
                    status_code=400,
                    detail="يجب تحديد سعر البيع أولاً قبل بدء العمل"
                )

        # Guard 2: delivered requires full payment + materials consumed
        if new_status == "delivered":
            # Must be fully paid
            if order.payment_status != PaymentStatus.paid:
                raise HTTPException(
                    status_code=400,
                    detail="لا يمكن التسليم قبل الدفع الكامل"
                )
            # Must have materials consumed (check both legacy cell usage and new material usage)
            has_materials = (
                db.query(OrderMaterialUsage).filter_by(order_id=order_id).count() > 0
                or db.query(OrderCellUsage).filter_by(order_id=order_id).count() > 0
            )
            if not has_materials:
                raise HTTPException(
                    status_code=400,
                    detail="لم يتم خصم المواد الأولية من المخزون بعد — استخدم خصم الخامات أولاً"
                )

        # Guard 3: Cannot cancel a delivered order
        if new_status == "cancelled" and order.status == OrderStatus.delivered:
            raise HTTPException(
                status_code=400,
                detail="لا يمكن إلغاء طلب تم تسليمه بالفعل"
            )

        # Timestamps
        if new_status == "completed" and not order.completed_at:
            update_data["completed_at"] = datetime.utcnow()
        if new_status == "delivered" and not order.delivered_at:
            update_data["delivered_at"] = datetime.utcnow()
        if new_status == "cancelled":
            update_data["cancelled_at"] = datetime.utcnow()

    for k, v in update_data.items():
        setattr(order, k, v)

    # Recalculate profit
    order.total_cost = (order.material_cost or 0) + (order.labor_cost or 0)
    order.profit = (order.selling_price or 0) - order.total_cost - (order.discount_applied or 0)

    # Activity Log
    change_type = "حالة الطلب" if new_status else "تعديل بيانات"
    action_val = new_status if new_status else "update"
    log_activity(
        db=db,
        worker_id=current_user.id,
        action=action_val,
        entity_type="order",
        entity_id=order.id,
        new_value=update_data
    )

    db.commit()
    db.refresh(order)

    return order


# ══════════════════════════════════════════════════════════
#  Order Payments — دفعات العملاء
# ══════════════════════════════════════════════════════════
@router.get("/{order_id}/payments", response_model=List[OrderPaymentResponse])
def list_order_payments(order_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    order = db.query(WorkshopOrder).filter(WorkshopOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="الطلب غير موجود")
    return db.query(Payment).filter(Payment.order_id == order_id).all()


@router.post("/{order_id}/payment", response_model=OrderPaymentResponse, status_code=201)
def record_order_payment(
    order_id: int,
    data: OrderPaymentCreate,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    """
    Record a customer payment (deposit/partial/final).
    This creates a CashTransaction IN and updates the order's payment_status.
    """
    order = db.query(WorkshopOrder).filter(WorkshopOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="الطلب غير موجود")

    amount = Decimal(str(data.amount))
    if amount <= 0:
        raise HTTPException(status_code=400, detail="المبلغ يجب أن يكون أكبر من صفر")

    # Record cash coming IN to the drawer
    customer_name = order.customer.name if order.customer else f"عميل #{order.customer_id}"
    cash_txn = record_cash_in(
        db=db,
        amount=amount,
        method=data.method,
        category="order_payment",
        recorded_by=current_user.id,
        ref_type="order",
        ref_id=order_id,
        description=f"دفعة من {customer_name} — طلب {order.serial_number} ({data.payment_type})",
    )

    # Create Payment record
    payment = Payment(
        order_id=order_id,
        cash_txn_id=cash_txn.id,
        received_by=current_user.id,
        amount=amount,
        method=data.method,
        type=data.payment_type,
        notes=data.notes,
        paid_at=datetime.utcnow(),
    )
    db.add(payment)
    db.flush()

    # Update order payment_status — aggregate at the DB to avoid loading all rows.
    from sqlalchemy import func as _func
    total_paid = (
        db.query(_func.coalesce(_func.sum(Payment.amount), 0))
        .filter(
            Payment.order_id == order_id,
            Payment.type != PaymentType.refund,
        )
        .scalar()
    ) or Decimal("0")
    total_paid = Decimal(str(total_paid))
    selling = Decimal(str(order.selling_price or 0))
    if total_paid >= selling and selling > 0:
        order.payment_status = PaymentStatus.paid
    elif total_paid > 0:
        order.payment_status = PaymentStatus.partial
    else:
        order.payment_status = PaymentStatus.unpaid

    # Auto-bump the order status if it was blocked waiting for deposit
    if order.status == OrderStatus.pending_deposit and order.payment_status != PaymentStatus.unpaid:
        if selling > 0:
            order.status = OrderStatus.in_progress

    log_activity(
        db=db,
        worker_id=current_user.id,
        action="payment",
        entity_type="order",
        entity_id=order.id,
        new_value={"amount": float(amount), "type": data.payment_type}
    )

    db.commit()
    db.refresh(payment)

    return payment


# ══════════════════════════════════════════════════════════
#  Material Consumption — خصم خامات من المخزون
#  يتم فقط إذا الطلب مكتمل وتم الدفع
# ══════════════════════════════════════════════════════════
@router.post("/{order_id}/consume-materials", status_code=201)
def consume_materials_for_order(
    order_id: int,
    data: OrderConsumeRequest,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    """
    Deduct inventory items for a completed & paid order.
    Creates InventoryTransaction(type=consume) + OrderCellUsage/OrderMaterialUsage records.
    Updates material_cost on the order.
    """
    order = db.query(WorkshopOrder).filter(WorkshopOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="الطلب غير موجود")

    # Enforce: order must be in active work or later
    allowed = (OrderStatus.in_progress, OrderStatus.testing, OrderStatus.completed, OrderStatus.delivered)
    if order.status not in allowed:
        raise HTTPException(
            status_code=400,
            detail="لا يمكن خصم الخامات إلا بعد بدء العمل على الطلب (قيد العمل أو لاحقاً)"
        )

    total_material_cost = Decimal("0.0")
    consumed_items = []
    audit_old = []

    # Idempotency guard: reject if the same (material, qty) has already been
    # consumed for this order. Prevents double-click duplicates without
    # blocking legitimate "needed extra" follow-ups (different qty allowed).
    existing = (
        db.query(OrderMaterialUsage.material_id, OrderMaterialUsage.quantity)
        .filter(OrderMaterialUsage.order_id == order_id)
        .all()
    )
    existing_pairs = {(m, Decimal(str(q))) for m, q in existing}

    for item in data.items:
        qty = Decimal(str(item.quantity))

        # ── Unified: all items (including cells) live in Material table ──
        # cell_model_id is no longer accepted — frontend must send material_id.
        if not item.material_id:
            if item.cell_model_id is not None:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "خصم خامات: يجب إرسال material_id بدلاً من cell_model_id "
                        "(الخلايا أصبحت ضمن جدول الخامات الموحد)"
                    ),
                )
            raise HTTPException(status_code=400, detail="يجب تحديد المادة لكل عنصر")

        if (item.material_id, qty) in existing_pairs:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"تم خصم هذه المادة بنفس الكمية مسبقاً لهذا الطلب "
                    f"(material_id={item.material_id}, qty={qty}). "
                    "غيّر الكمية أو احذف الإدخال السابق إذا كان عن طريق الخطأ."
                ),
            )

        inv_item = db.query(Material).filter(Material.id == item.material_id).first()
        if not inv_item:
            raise HTTPException(status_code=404, detail=f"الصنف غير موجود (ID: {item.material_id})")

        # Capture pre-state for audit.
        audit_old.append({
            "material_id": inv_item.id,
            "name": inv_item.name,
            "stock_before": int(inv_item.stock_qty or 0),
            "unit_cost_before": float(inv_item.unit_cost or 0),
        })

        # FIFO consume: drains oldest batch first, computes COGS, decrements stock.
        inv_txn, line_cogs = fifo_consume_material(
            db=db,
            material_id=inv_item.id,
            quantity=qty,
            txn_type=InventoryTxnType.consume,
            recorded_by=current_user.id,
            ref_type="order",
            ref_id=order_id,
            notes=f"استهلاك في طلب {order.serial_number}",
        )
        unit_cost = (line_cogs / qty) if qty > 0 else Decimal(0)
        total_material_cost += line_cogs

        usage = OrderMaterialUsage(
            order_id=order_id,
            material_id=inv_item.id,
            inv_txn_id=inv_txn.id,
            quantity=qty,
            unit_cost=unit_cost,
            total_cost=line_cogs,
        )
        db.add(usage)
        consumed_items.append({
            "name": inv_item.name,
            "quantity": int(qty),
            "unit_cost": float(unit_cost),
            "total": float(line_cogs),
        })

    # Update order costs
    order.material_cost = (order.material_cost or 0) + total_material_cost
    order.total_cost = (order.material_cost or 0) + (order.labor_cost or 0)
    order.profit = (order.selling_price or 0) - order.total_cost - (order.discount_applied or 0)

    log_activity(
        db=db,
        worker_id=current_user.id,
        action="consume_materials",
        entity_type="order",
        entity_id=order.id,
        old_value={"items": audit_old},
        new_value={"items": consumed_items, "cost": float(total_material_cost)}
    )
    db.commit()

    return {
        "status": "success",
        "order_id": order_id,
        "items_consumed": consumed_items,
        "total_material_cost_added": float(total_material_cost),
        "order_material_cost": float(order.material_cost),
        "order_profit": float(order.profit),
    }

@router.get("/{order_id}/bom")
def get_order_bom(order_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    """Fetch all consumed materials for an order (unified: cells + materials)."""
    order = db.query(WorkshopOrder).filter(WorkshopOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="الطلب غير موجود")

    bom = []

    # Legacy: read old OrderCellUsage records (for orders created before unification)
    cells_usage = db.query(OrderCellUsage).filter(OrderCellUsage.order_id == order_id).all()
    for c in cells_usage:
        bom.append({
            "id": c.id,
            "type": "material",  # treat as material for frontend consistency
            "item_id": c.cell_model_id,
            "name": c.cell_model.name if c.cell_model else "خلية (قديم)",
            "quantity": int(c.quantity),
            "unit_cost": float(c.unit_cost),
            "total_cost": float(c.total_cost)
        })

    # New: unified OrderMaterialUsage (all items including cells)
    mats_usage = db.query(OrderMaterialUsage).filter(OrderMaterialUsage.order_id == order_id).all()
    for m in mats_usage:
        bom.append({
            "id": m.id,
            "type": "material",
            "item_id": m.material_id,
            "name": m.material.name if m.material else "خامة مجهولة",
            "quantity": int(m.quantity),
            "unit_cost": float(m.unit_cost),
            "total_cost": float(m.total_cost)
        })

    return bom
