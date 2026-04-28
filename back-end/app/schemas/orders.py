"""Schemas for Orders."""

from pydantic import BaseModel, model_validator
from typing import Optional, List
from decimal import Decimal
from datetime import date, datetime


class OrderCreate(BaseModel):
    customer_id: int
    assigned_to: int
    order_type: str  # assembly | repair | custom
    template_id: Optional[int] = None
    chemistry_used: Optional[str] = None
    pack_config: Optional[str] = None
    series_count: Optional[int] = None
    parallel_count: Optional[int] = None
    total_cells: Optional[int] = None
    priority: str = "normal"
    due_date: Optional[date] = None
    selling_price: Optional[Decimal] = 0
    notes: Optional[str] = None

    @model_validator(mode='after')
    def compute_pack_fields(self):
        """Auto-compute pack_config and total_cells from S×P"""
        if self.series_count and self.parallel_count:
            self.total_cells = self.series_count * self.parallel_count
            if not self.pack_config:
                self.pack_config = f"{self.series_count}S{self.parallel_count}P"
        return self


class OrderUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    assigned_to: Optional[int] = None
    due_date: Optional[date] = None
    material_cost: Optional[Decimal] = None
    labor_cost: Optional[Decimal] = None
    selling_price: Optional[Decimal] = None
    discount_applied: Optional[Decimal] = None
    warranty_months: Optional[int] = None
    delivery_method: Optional[str] = None
    delivery_cost: Optional[Decimal] = None
    delivery_address: Optional[str] = None
    notes: Optional[str] = None


class OrderResponse(BaseModel):
    id: int
    serial_number: Optional[str] = None
    customer_id: int
    order_type: str
    status: str
    priority: str
    assigned_to: int
    created_by: int
    pack_config: Optional[str] = None
    series_count: Optional[int] = None
    parallel_count: Optional[int] = None
    total_cells: Optional[int] = None
    chemistry_used: Optional[str] = None
    material_cost: Optional[Decimal] = 0
    labor_cost: Optional[Decimal] = 0
    total_cost: Optional[Decimal] = 0
    selling_price: Optional[Decimal] = 0
    profit: Optional[Decimal] = 0
    payment_status: str
    due_date: Optional[date] = None
    notes: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None
    delivered_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class OrderListResponse(BaseModel):
    id: int
    serial_number: Optional[str] = None
    customer_name: Optional[str] = None
    order_type: str
    status: str
    priority: str
    selling_price: Optional[Decimal] = 0
    payment_status: str
    due_date: Optional[date] = None
    created_at: datetime


# ── Order Payments ─────────────────────────────────────
class OrderPaymentCreate(BaseModel):
    amount: Decimal
    method: str = "cash"
    payment_type: str = "partial"  # deposit | partial | final
    notes: Optional[str] = None


class OrderPaymentResponse(BaseModel):
    id: int
    order_id: int
    amount: Decimal
    method: str
    type: str
    notes: Optional[str] = None
    paid_at: datetime

    class Config:
        from_attributes = True


# ── Material Consumption (خصم خامات) ──────────────────
class ConsumeItemRequest(BaseModel):
    """Single item to consume from inventory for an order."""
    cell_model_id: Optional[int] = None
    material_id: Optional[int] = None
    quantity: Decimal


class OrderConsumeRequest(BaseModel):
    """Consume multiple items from inventory for a completed & paid order."""
    items: List[ConsumeItemRequest]

