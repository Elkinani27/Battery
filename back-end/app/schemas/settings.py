"""Schemas for Settings: Workers, App Settings, Repair Presets."""

from pydantic import BaseModel
from typing import Optional
from decimal import Decimal
from datetime import datetime


# ── Workers ────────────────────────────────────────────
class WorkerCreate(BaseModel):
    name: str
    username: str
    pin_code: str
    role: str = "technician"
    partner_id: Optional[int] = None
    base_salary: Optional[Decimal] = 0


class WorkerUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    partner_id: Optional[int] = None
    base_salary: Optional[Decimal] = None


class WorkerResponse(BaseModel):
    id: int
    name: str
    username: str
    role: str
    is_active: bool
    partner_id: Optional[int] = None
    base_salary: Optional[Decimal] = 0
    created_at: datetime

    class Config:
        from_attributes = True


class PasswordReset(BaseModel):
    new_pin_code: str


# ── App Settings ───────────────────────────────────────
class AppSettingResponse(BaseModel):
    id: int
    key: str
    value: Optional[str] = None
    description: Optional[str] = None

    class Config:
        from_attributes = True


class AppSettingUpdate(BaseModel):
    value: str


# ── Repair Presets ─────────────────────────────────────
class RepairPresetCreate(BaseModel):
    name: str
    common_cause: Optional[str] = None
    typical_fix: Optional[str] = None
    estimated_cost: Optional[Decimal] = None
    estimated_hours: Optional[Decimal] = None


class RepairPresetResponse(BaseModel):
    id: int
    name: str
    common_cause: Optional[str] = None
    typical_fix: Optional[str] = None
    estimated_cost: Optional[Decimal] = None
    estimated_hours: Optional[Decimal] = None
    is_active: bool

    class Config:
        from_attributes = True
