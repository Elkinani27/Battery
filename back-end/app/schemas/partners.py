from pydantic import BaseModel, Field
from typing import Optional, List
from decimal import Decimal
from datetime import datetime

class PartnerBase(BaseModel):
    name: str
    role: Optional[str] = None
    share_pct: Decimal
    monthly_salary: Decimal = Field(default=0)
    total_invested: Decimal = Field(default=0)
    phone: Optional[str] = None

class PartnerCreate(PartnerBase):
    pass

class PartnerUpdate(PartnerBase):
    name: Optional[str] = None
    share_pct: Optional[Decimal] = None
    is_active: Optional[bool] = None

class PartnerResponse(PartnerBase):
    id: int
    is_active: bool
    total_invested: Decimal
    total_withdrawn: Decimal

    class Config:
        from_attributes = True

class PartnerBalanceResponse(BaseModel):
    partner_id: int
    name: str
    monthly_salary: Decimal
    total_withdrawn_this_month: Decimal
    profit_share_this_month: Decimal
    net_balance: Decimal

# ── Capital Transactions ─────────────────────────────────
from datetime import date
from app.models.finance import WithdrawalType

class CapitalContributionBase(BaseModel):
    amount: Decimal
    contribution_date: date = Field(default_factory=date.today)
    method: str = "cash"
    notes: Optional[str] = None

class CapitalContributionCreate(CapitalContributionBase):
    pass

class CapitalContributionResponse(CapitalContributionBase):
    id: int
    partner_id: int
    cash_txn_id: int
    recorded_by: int
    class Config:
        from_attributes = True

class CapitalReductionBase(BaseModel):
    amount: Decimal
    reduction_date: date = Field(default_factory=date.today)
    method: str = "cash"
    reason: Optional[str] = None

class CapitalReductionCreate(CapitalReductionBase):
    pass

class CapitalReductionResponse(CapitalReductionBase):
    id: int
    partner_id: int
    cash_txn_id: int
    recorded_by: int
    class Config:
        from_attributes = True

# ── Withdrawals (السلف / السحب) ───────────────────────
class PartnerWithdrawalBase(BaseModel):
    amount: Decimal
    type: WithdrawalType
    withdrawal_date: date = Field(default_factory=date.today)
    method: str = "cash"
    notes: Optional[str] = None

class PartnerWithdrawalCreate(PartnerWithdrawalBase):
    pass

class PartnerWithdrawalResponse(PartnerWithdrawalBase):
    id: int
    partner_id: int
    cash_txn_id: int
    period_id: Optional[int] = None
    approved_by: int
    is_settled: bool
    settled_in_distribution_id: Optional[int] = None
    settled_at: Optional[datetime] = None
    class Config:
        from_attributes = True
