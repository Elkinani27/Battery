"""Schemas for Suppliers: CRUD + Payment + Ledger."""

from pydantic import BaseModel
from typing import Optional, List
from decimal import Decimal
from datetime import date, datetime


# ── Supplier CRUD ──────────────────────────────────────
class SupplierCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    location: Optional[str] = None
    type: Optional[str] = None
    notes: Optional[str] = None


class SupplierUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    type: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


class SupplierResponse(BaseModel):
    id: int
    name: str
    phone: Optional[str] = None
    location: Optional[str] = None
    type: Optional[str] = None
    notes: Optional[str] = None
    is_active: bool

    class Config:
        from_attributes = True


class SupplierWithBalance(SupplierResponse):
    """Supplier response with current balance owed."""
    balance: Decimal = Decimal("0.0")


# ── Supplier Ledger ────────────────────────────────────
class SupplierLedgerResponse(BaseModel):
    id: int
    supplier_id: int
    direction: str
    amount: Decimal
    cash_txn_id: Optional[int] = None
    ref_type: Optional[str] = None
    ref_id: Optional[int] = None
    balance_after: Decimal
    notes: Optional[str] = None
    txn_date: date
    recorded_by: int

    class Config:
        from_attributes = True


# ── Supplier Payment ──────────────────────────────────
class SupplierPaymentRequest(BaseModel):
    """Request to pay a supplier (reduce debt)."""
    amount: Decimal
    method: str = "cash"
    notes: Optional[str] = None
