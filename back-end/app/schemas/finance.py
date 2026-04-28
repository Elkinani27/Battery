"""Schemas for Finance: Cash Transactions & Expenses."""

from pydantic import BaseModel
from typing import Optional
from decimal import Decimal
from datetime import date, datetime


# ── Cash Transactions ──────────────────────────────────
class CashTxnCreate(BaseModel):
    direction: str  # in | out
    category: str
    amount: Decimal
    method: str = "cash"
    ref_type: Optional[str] = None
    ref_id: Optional[int] = None
    description: Optional[str] = None
    txn_date: date


class TransferCreate(BaseModel):
    source_method: str
    target_method: str
    amount: Decimal
    description: Optional[str] = None
    txn_date: Optional[date] = None


class CashTxnResponse(BaseModel):
    id: int
    period_id: int
    direction: str
    category: str
    amount: Decimal
    method: str
    ref_type: Optional[str] = None
    description: Optional[str] = None
    txn_date: date
    recorded_by: int
    created_at: datetime

    class Config:
        from_attributes = True


# ── Expenses ───────────────────────────────────────────
class ExpenseCreate(BaseModel):
    category: str
    amount: Decimal
    description: Optional[str] = None
    expense_date: date
    preset_id: Optional[int] = None
    is_recurring: bool = False
    method: str = "cash"


class ExpenseResponse(BaseModel):
    id: int
    category: str
    amount: Decimal
    description: Optional[str] = None
    expense_date: date
    is_recurring: bool
    recorded_by: int

    class Config:
        from_attributes = True


# ── Daily Cash ─────────────────────────────────────────
class DailyCashResponse(BaseModel):
    id: int
    balance_date: date
    opening_balance: Decimal
    total_in: Decimal
    total_out: Decimal
    expected_closing: Decimal
    actual_closing: Optional[Decimal] = None
    discrepancy: Decimal

    class Config:
        from_attributes = True


class CloseDrawerRequest(BaseModel):
    actual_closing: Decimal
    method: str = "cash"
