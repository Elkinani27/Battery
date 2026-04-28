"""Customers Router: CRUD + Detail with stats."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from decimal import Decimal

from app.core.database import get_db
from app.models.customers import Customer
from app.models.orders import WorkshopOrder, OrderStatus
from app.models.warranty import CustomerContactLog, CustomerFeedback
from app.schemas.customers import (
    CustomerCreate, CustomerUpdate, CustomerResponse, CustomerDetailResponse,
    ContactLogCreate, ContactLogResponse, CustomerFeedbackCreate, CustomerFeedbackResponse
)
from datetime import datetime
from app.core.security import get_current_user
from app.models.users import Worker
from app.utils.activity import log_activity

router = APIRouter()


@router.get("/", response_model=List[CustomerResponse])
def list_customers(
    skip: int = 0, limit: int = 100,
    search: str = None,
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    q = db.query(Customer)
    if search:
        q = q.filter(
            Customer.name.ilike(f"%{search}%") | Customer.phone.ilike(f"%{search}%")
        )
    return q.order_by(Customer.id.desc()).offset(skip).limit(limit).all()


@router.post("/", response_model=CustomerResponse, status_code=201)
def create_customer(data: CustomerCreate, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    customer = Customer(**data.model_dump())
    db.add(customer)
    db.flush()
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="customer", entity_id=customer.id, new_value={"name": customer.name, "phone": customer.phone})
    db.commit()
    db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerDetailResponse)
def get_customer(customer_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="العميل غير موجود")

    total_orders = db.query(func.count(WorkshopOrder.id)).filter(
        WorkshopOrder.customer_id == customer_id,
        WorkshopOrder.status != OrderStatus.cancelled,
    ).scalar() or 0

    total_spent = db.query(func.sum(WorkshopOrder.selling_price)).filter(
        WorkshopOrder.customer_id == customer_id,
        WorkshopOrder.status != OrderStatus.cancelled,
    ).scalar() or Decimal(0)

    return CustomerDetailResponse(
        id=customer.id,
        name=customer.name,
        phone=customer.phone,
        type=customer.type or "individual",
        address=customer.address,
        source=customer.source,
        tier=customer.tier or "standard",
        discount_pct=customer.discount_pct,
        notes=customer.notes,
        created_at=customer.created_at,
        total_orders=total_orders,
        total_spent=total_spent,
    )


@router.put("/{customer_id}", response_model=CustomerResponse)
def update_customer(customer_id: int, data: CustomerUpdate, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="العميل غير موجود")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(customer, k, v)
    log_activity(db=db, worker_id=current_user.id, action="update", entity_type="customer", entity_id=customer.id, new_value=data.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(customer)
    return customer


@router.post("/{customer_id}/contact-logs", response_model=ContactLogResponse)
def add_contact_log(
    customer_id: int, 
    data: ContactLogCreate, 
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user)
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="العميل غير موجود")
        
    log = CustomerContactLog(
        customer_id=customer_id,
        order_id=data.order_id,
        contact_method=data.contact_method,
        direction=data.direction,
        summary=data.summary,
        contacted_by=current_user.id,
        contacted_at=datetime.utcnow()
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


@router.get("/{customer_id}/contact-logs", response_model=List[ContactLogResponse])
def get_contact_logs(customer_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    logs = db.query(CustomerContactLog).filter(CustomerContactLog.customer_id == customer_id).order_by(CustomerContactLog.contacted_at.desc()).all()
    # If the direction enum needs to be returned as a string, Pydantic handles it
    return logs


@router.post("/{customer_id}/feedbacks", response_model=CustomerFeedbackResponse)
def add_customer_feedback(
    customer_id: int, 
    data: CustomerFeedbackCreate, 
    db: Session = Depends(get_db),
    current_user: Worker = Depends(get_current_user),
):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="العميل غير موجود")
        
    feedback = CustomerFeedback(
        customer_id=customer_id,
        order_id=data.order_id,
        rating=data.rating,
        comment=data.comment,
        created_at=datetime.utcnow()
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)
    return feedback


@router.get("/{customer_id}/feedbacks", response_model=List[CustomerFeedbackResponse])
def get_customer_feedbacks(customer_id: int, db: Session = Depends(get_db), current_user: Worker = Depends(get_current_user)):
    feedbacks = db.query(CustomerFeedback).filter(CustomerFeedback.customer_id == customer_id).order_by(CustomerFeedback.created_at.desc()).all()
    return feedbacks
