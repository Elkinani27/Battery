"""Dashboard Router: Aggregated stats for the overview page."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from decimal import Decimal
from datetime import date

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.users import Worker
from app.models.orders import WorkshopOrder, OrderStatus
from app.models.customers import Customer
from app.models.core_inventory import Material, MaterialCategory
from app.models.tasks import Task, TaskStatus

router = APIRouter()


@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    today = date.today()
    first_of_month = today.replace(day=1)

    # Orders
    total_orders = db.query(func.count(WorkshopOrder.id)).scalar() or 0
    active_orders = db.query(func.count(WorkshopOrder.id)).filter(
        WorkshopOrder.status.in_([OrderStatus.in_progress, OrderStatus.testing, OrderStatus.pending_deposit])
    ).scalar() or 0
    completed_this_month = db.query(func.count(WorkshopOrder.id)).filter(
        WorkshopOrder.status.in_([OrderStatus.completed, OrderStatus.delivered]),
        WorkshopOrder.completed_at >= first_of_month,
    ).scalar() or 0

    # Revenue
    monthly_revenue = db.query(func.sum(WorkshopOrder.selling_price)).filter(
        WorkshopOrder.status.in_([OrderStatus.completed, OrderStatus.delivered]),
        WorkshopOrder.completed_at >= first_of_month,
    ).scalar() or Decimal(0)

    # Customers
    total_customers = db.query(func.count(Customer.id)).scalar() or 0

    # Inventory alerts (unified: all items are in Material table)
    cell_cat = db.query(MaterialCategory).filter(MaterialCategory.name == "Cell").first()
    cell_cat_id = cell_cat.id if cell_cat else -1

    low_stock_cells = db.query(func.count(Material.id)).filter(
        Material.is_active == True,
        Material.category_id == cell_cat_id,
        Material.stock_qty < Material.min_stock_level,
    ).scalar() or 0

    low_stock_materials = db.query(func.count(Material.id)).filter(
        Material.is_active == True,
        Material.category_id != cell_cat_id,
        Material.stock_qty < Material.min_stock_level,
    ).scalar() or 0

    # Tasks
    pending_tasks = db.query(func.count(Task.id)).filter(
        Task.status.in_([TaskStatus.todo, TaskStatus.in_progress])
    ).scalar() or 0

    return {
        "total_orders": total_orders,
        "active_orders": active_orders,
        "completed_this_month": completed_this_month,
        "monthly_revenue": float(monthly_revenue),
        "total_customers": total_customers,
        "low_stock_cells": low_stock_cells,
        "low_stock_materials": low_stock_materials,
        "low_stock_total": low_stock_cells + low_stock_materials,
        "pending_tasks": pending_tasks,
    }
