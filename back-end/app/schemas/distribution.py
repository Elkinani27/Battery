from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from decimal import Decimal
from datetime import datetime, date

# ── OverheadExpense ──────────────────────────────────────
class OverheadExpenseBase(BaseModel):
    name: str
    category: str
    amount: Decimal
    expense_month: date
    notes: Optional[str] = None

class OverheadExpenseCreate(OverheadExpenseBase):
    pass

class OverheadExpenseResponse(OverheadExpenseBase):
    id: int
    cash_txn_id: Optional[int] = None
    period_id: Optional[int] = None
    recorded_by: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ── ProfitAllocationConfig ───────────────────────────────
class ProfitAllocationConfigBase(BaseModel):
    tax_pct: Decimal = Decimal('0.0')
    reserve_pct: Decimal = Decimal('5.0')
    partner_pool_pct: Decimal
    employee_pool_pct: Decimal
    employee_distribution_method: str = "points"
    effective_from: date
    notes: Optional[str] = None

class ProfitAllocationConfigCreate(ProfitAllocationConfigBase):
    pass

class ProfitAllocationConfigResponse(ProfitAllocationConfigBase):
    id: int
    created_by: int
    model_config = ConfigDict(from_attributes=True)


# ── ReserveAccount ───────────────────────────────────────
class ReserveAccountResponse(BaseModel):
    id: int
    period_id: int
    distribution_id: Optional[int] = None
    amount: Decimal
    reason: str
    running_balance: Decimal
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


# ── ProfitDistribution ───────────────────────────────────
class ProfitDistributionDetailResponse(BaseModel):
    id: int
    worker_id: int
    partner_id: Optional[int] = None
    partner_share: Decimal
    employee_points: Decimal
    employee_share: Decimal
    gross_amount: Decimal
    deductions: Decimal
    net_amount: Decimal
    is_paid: bool
    paid_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

class ProfitDistributionMasterResponse(BaseModel):
    id: int
    period_id: int
    config_id: int
    total_revenue: Decimal
    total_cogs: Decimal
    gross_profit: Decimal
    total_salaries: Decimal
    total_overhead: Decimal
    total_expenses: Decimal
    total_depreciation: Decimal
    net_profit: Decimal
    tax_amount: Decimal
    reserve_amount: Decimal
    distributable_profit: Decimal
    partner_pool_amount: Decimal
    employee_pool_amount: Decimal
    total_points: Decimal
    point_value: Decimal
    total_deductions: Decimal
    total_distributed: Decimal
    approved_by: int
    approved_at: datetime
    notes: Optional[str] = None
    details: List[ProfitDistributionDetailResponse] = []
    model_config = ConfigDict(from_attributes=True)

class DistributionCalculateResult(BaseModel):
    period_id: int
    total_revenue: Decimal
    total_cogs: Decimal
    gross_profit: Decimal
    total_salaries: Decimal
    total_overhead: Decimal
    total_expenses: Decimal
    total_depreciation: Decimal
    net_profit: Decimal
    tax_amount: Decimal
    reserve_amount: Decimal
    distributable_profit: Decimal
    partner_pool_amount: Decimal
    employee_pool_amount: Decimal
    total_points: Decimal
    point_value: Decimal
    partner_splits: List[dict] = []
    employee_splits: List[dict] = []

class DistributionApproveRequest(BaseModel):
    notes: Optional[str] = None
