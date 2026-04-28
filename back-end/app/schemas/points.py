from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import date, datetime
from decimal import Decimal

# ── TaskPointsCatalog ─────────────────────────────────────
class TaskPointsCatalogBase(BaseModel):
    task_name: str
    description: Optional[str] = None
    points: Decimal
    unit_label: str = "للمهمة"
    category: Optional[str] = None
    effective_from: date

class TaskPointsCatalogCreate(TaskPointsCatalogBase):
    pass

class TaskPointsCatalogUpdate(BaseModel):
    task_name: Optional[str] = None
    description: Optional[str] = None
    points: Optional[Decimal] = None
    unit_label: Optional[str] = None
    category: Optional[str] = None
    effective_from: Optional[date] = None
    is_active: Optional[bool] = None

class TaskPointsCatalogResponse(TaskPointsCatalogBase):
    id: int
    is_active: bool
    created_by: int
    model_config = ConfigDict(from_attributes=True)


# ── EmployeeTaskLog ───────────────────────────────────────
class EmployeeTaskLogBase(BaseModel):
    catalog_id: int
    order_id: Optional[int] = None
    quantity: int = 1
    notes: Optional[str] = None
    logged_date: date

class EmployeeTaskLogCreate(EmployeeTaskLogBase):
    pass

class EmployeeTaskLogUpdate(BaseModel):
    quantity: Optional[int] = None
    notes: Optional[str] = None

class EmployeeTaskLogResponse(EmployeeTaskLogBase):
    id: int
    worker_id: int
    earned_points: Decimal
    is_approved: bool
    approved_by: Optional[int] = None
    approved_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)
