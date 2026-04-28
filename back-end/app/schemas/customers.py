"""Schemas for Customers."""

from pydantic import BaseModel
from typing import Optional
from decimal import Decimal
from datetime import datetime


class CustomerBase(BaseModel):
    name: str
    phone: Optional[str] = None
    type: str = "individual"  # individual | workshop | company
    address: Optional[str] = None
    source: Optional[str] = None
    tier: str = "standard"
    discount_pct: Decimal = 0
    notes: Optional[str] = None


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    type: Optional[str] = None
    address: Optional[str] = None
    tier: Optional[str] = None
    discount_pct: Optional[Decimal] = None
    notes: Optional[str] = None


class CustomerResponse(CustomerBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class CustomerDetailResponse(CustomerResponse):
    total_orders: int = 0
    total_spent: Decimal = 0

class ContactLogCreate(BaseModel):
    contact_method: str
    direction: str
    summary: str
    order_id: Optional[int] = None

class ContactLogResponse(BaseModel):
    id: int
    customer_id: int
    order_id: Optional[int] = None
    contact_method: str
    direction: str
    summary: str
    contacted_by: int
    contacted_at: datetime
    
    class Config:
        from_attributes = True

class CustomerFeedbackCreate(BaseModel):
    order_id: int
    rating: int  # 1 to 5
    comment: Optional[str] = None

class CustomerFeedbackResponse(BaseModel):
    id: int
    customer_id: int
    order_id: int
    rating: int
    comment: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
