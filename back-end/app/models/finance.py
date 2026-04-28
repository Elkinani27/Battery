"""Finance: financial_period, cash_transaction, expense_preset, expense,
   capital_contribution, partner_withdrawal, monthly_summary,
   daily_cash_balance, partner, profit_distribution,
   capital_reduction, overhead_expense, profit_allocation_config,
   reserve_account, profit_distribution_master, profit_distribution_detail"""

from sqlalchemy import (
    Column, Integer, String, Boolean, Text, Numeric, Enum, Date, DateTime,
    ForeignKey, UniqueConstraint
)
from sqlalchemy.orm import relationship
from app.models.base import Base
import enum


# ── Enums ──────────────────────────────────────────────
class PeriodStatus(str, enum.Enum):
    open = "open"
    closed = "closed"
    locked = "locked"


class TxnDirection(str, enum.Enum):
    in_ = "in"
    out = "out"


class Recurrence(str, enum.Enum):
    monthly = "monthly"
    weekly = "weekly"
    quarterly = "quarterly"


class WithdrawalType(str, enum.Enum):
    salary = "salary"
    profit_share = "profit_share"
    advance = "advance"
    personal = "personal"


class TxnMethod(str, enum.Enum):
    cash = "cash"
    vodafone_cash = "vodafone_cash"
    instapay = "instapay"
    bank_transfer = "bank_transfer"


# ── Models ─────────────────────────────────────────────
class Partner(Base):
    __tablename__ = "partner"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    role = Column(String(100), nullable=True)
    share_pct = Column(Numeric(5, 2), nullable=False)
    monthly_salary = Column(Numeric(10, 2), default=0)
    total_invested = Column(Numeric(12, 2), default=0)
    total_withdrawn = Column(Numeric(12, 2), default=0)
    phone = Column(String(20), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    # Relationships
    worker = relationship("Worker", back_populates="partner", uselist=False)
    contributions = relationship("CapitalContribution", back_populates="partner")
    withdrawals = relationship("PartnerWithdrawal", back_populates="partner")
    distributions = relationship("ProfitDistribution", back_populates="partner")


class FinancialPeriod(Base):
    __tablename__ = "financial_period"

    id = Column(Integer, primary_key=True)
    period_label = Column(String(20), unique=True, nullable=False)  # 2025-04
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    status = Column(Enum(PeriodStatus), default=PeriodStatus.open, nullable=False)
    closed_by = Column(Integer, ForeignKey("worker.id"), nullable=True)
    closed_at = Column(DateTime, nullable=True)

    # Relationships
    transactions = relationship("CashTransaction", back_populates="period")
    summaries = relationship("MonthlySummary", back_populates="period")
    distributions = relationship("ProfitDistribution", back_populates="period")
    closed_by_worker = relationship("Worker", foreign_keys=[closed_by])


class CashTransaction(Base):
    __tablename__ = "cash_transaction"

    id = Column(Integer, primary_key=True)
    period_id = Column(Integer, ForeignKey("financial_period.id"), nullable=False)
    direction = Column(Enum(TxnDirection), nullable=False)
    category = Column(String(50), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    method = Column(String(50), nullable=False)
    ref_type = Column(String(50), nullable=True)
    ref_id = Column(Integer, nullable=True)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    description = Column(Text, nullable=True)
    txn_date = Column(Date, nullable=False)
    created_at = Column(DateTime, nullable=False)

    # Relationships
    period = relationship("FinancialPeriod", back_populates="transactions")
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])


class ExpensePreset(Base):
    __tablename__ = "expense_preset"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    category = Column(String(50), nullable=False)
    default_amount = Column(Numeric(10, 2), nullable=False)
    recurrence = Column(Enum(Recurrence), default=Recurrence.monthly, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    notes = Column(Text, nullable=True)

    # Relationships
    expenses = relationship("Expense", back_populates="preset")


class Expense(Base):
    __tablename__ = "expense"

    id = Column(Integer, primary_key=True)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=False)
    preset_id = Column(Integer, ForeignKey("expense_preset.id"), nullable=True)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    category = Column(String(50), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    description = Column(String(300), nullable=True)
    expense_date = Column(Date, nullable=False)
    is_recurring = Column(Boolean, default=False, nullable=False)

    # Relationships
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    preset = relationship("ExpensePreset", back_populates="expenses")
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])


class CapitalContribution(Base):
    __tablename__ = "capital_contribution"

    id = Column(Integer, primary_key=True)
    partner_id = Column(Integer, ForeignKey("partner.id"), nullable=False)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=False)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    description = Column(Text, nullable=True)
    contribution_date = Column(Date, nullable=False)

    # Relationships
    partner = relationship("Partner", back_populates="contributions")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])


class PartnerWithdrawal(Base):
    __tablename__ = "partner_withdrawal"

    id = Column(Integer, primary_key=True)
    partner_id = Column(Integer, ForeignKey("partner.id"), nullable=False)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=False)
    period_id = Column(Integer, ForeignKey("financial_period.id"), nullable=True)
    amount = Column(Numeric(12, 2), nullable=False)
    type = Column(Enum(WithdrawalType), nullable=False)
    approved_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    notes = Column(Text, nullable=True)
    withdrawal_date = Column(Date, nullable=False)

    # ── Settlement fields (تسوية السلف) ──
    is_settled = Column(Boolean, default=False, nullable=False)
    settled_in_distribution_id = Column(Integer, nullable=True)  # FK added after ProfitDistributionMaster defined
    settled_at = Column(DateTime, nullable=True)

    # Relationships
    partner = relationship("Partner", back_populates="withdrawals")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    period = relationship("FinancialPeriod")
    approved_by_worker = relationship("Worker", foreign_keys=[approved_by])


class MonthlySummary(Base):
    __tablename__ = "monthly_summary"

    id = Column(Integer, primary_key=True)
    period_id = Column(Integer, ForeignKey("financial_period.id"), nullable=False)
    generated_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    total_revenue = Column(Numeric(14, 2), default=0)
    total_material_cost = Column(Numeric(14, 2), default=0)
    total_labor_cost = Column(Numeric(12, 2), default=0)
    total_fixed_expenses = Column(Numeric(12, 2), default=0)
    total_variable_expenses = Column(Numeric(12, 2), default=0)
    gross_profit = Column(Numeric(14, 2), default=0)
    net_profit = Column(Numeric(14, 2), default=0)
    total_orders_completed = Column(Integer, default=0)
    total_repairs = Column(Integer, default=0)
    new_customers = Column(Integer, default=0)
    total_capital_in = Column(Numeric(12, 2), default=0)
    total_withdrawals = Column(Numeric(12, 2), default=0)
    cash_balance = Column(Numeric(14, 2), default=0)
    generated_at = Column(DateTime, nullable=False)

    # Relationships
    period = relationship("FinancialPeriod", back_populates="summaries")
    generated_by_worker = relationship("Worker", foreign_keys=[generated_by])


class DailyCashBalance(Base):
    __tablename__ = "daily_cash_balance"
    __table_args__ = (UniqueConstraint('balance_date', 'method', name='uq_daily_balance_date_method'),)

    id = Column(Integer, primary_key=True)
    balance_date = Column(Date, nullable=False)
    method = Column(String(50), nullable=False, default="cash")
    opening_balance = Column(Numeric(14, 2), nullable=False)
    total_in = Column(Numeric(14, 2), default=0)
    total_out = Column(Numeric(14, 2), default=0)
    expected_closing = Column(Numeric(14, 2), default=0)
    actual_closing = Column(Numeric(14, 2), nullable=True)
    discrepancy = Column(Numeric(12, 2), default=0)
    counted_by = Column(Integer, ForeignKey("worker.id"), nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    counted_by_worker = relationship("Worker", foreign_keys=[counted_by])


class ProfitDistribution(Base):
    __tablename__ = "profit_distribution"

    id = Column(Integer, primary_key=True)
    partner_id = Column(Integer, ForeignKey("partner.id"), nullable=False)
    period_id = Column(Integer, ForeignKey("financial_period.id"), nullable=False)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    net_profit_of_period = Column(Numeric(14, 2), nullable=False)
    created_at = Column(DateTime, nullable=False)

    # Relationships
    partner = relationship("Partner", back_populates="distributions")
    period = relationship("FinancialPeriod", back_populates="distributions")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])


class DistributionConfig(Base):
    __tablename__ = "distribution_config"

    id = Column(Integer, primary_key=True)
    period_id = Column(Integer, ForeignKey("financial_period.id"), unique=True, nullable=False)
    is_frozen = Column(Boolean, default=False, nullable=False)  # تجميد الأرباح
    company_retain_pct = Column(Numeric(5, 2), default=60, nullable=False)
    partner_pool_pct = Column(Numeric(5, 2), default=40, nullable=False)
    approved = Column(Boolean, default=False, nullable=False)
    approved_by = Column(Integer, ForeignKey("worker.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    period = relationship("FinancialPeriod")
    approved_by_worker = relationship("Worker", foreign_keys=[approved_by])


class CapitalReduction(Base):
    """تخفيض رسمي لرأس المال — منفصل عن السحب الشخصي."""
    __tablename__ = "capital_reduction"

    id = Column(Integer, primary_key=True)
    partner_id = Column(Integer, ForeignKey("partner.id"), nullable=False)
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=False)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    reason = Column(Text, nullable=True)
    reduction_date = Column(Date, nullable=False)

    # Relationships
    partner = relationship("Partner")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])


class OverheadExpense(Base):
    """مصاريف الأوفرهيد الشهرية الثابتة — إيجار، كهرباء، إنترنت."""
    __tablename__ = "overhead_expense"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)               # "إيجار المحل"
    category = Column(String(100), nullable=False)            # "إيجار" / "كهرباء" / "إنترنت"
    amount = Column(Numeric(12, 2), nullable=False)
    expense_month = Column(Date, nullable=False)              # أول يوم في الشهر
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=True)
    period_id = Column(Integer, ForeignKey("financial_period.id"), nullable=True)
    recorded_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False)

    # Relationships
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
    period = relationship("FinancialPeriod")
    recorded_by_worker = relationship("Worker", foreign_keys=[recorded_by])


class ProfitAllocationConfig(Base):
    """إعدادات نسب التوزيع الديناميكية — مع تاريخ سريان."""
    __tablename__ = "profit_allocation_config"

    id = Column(Integer, primary_key=True)
    tax_pct = Column(Numeric(5, 2), default=0, nullable=False)          # ضرائب (0% حالياً)
    reserve_pct = Column(Numeric(5, 2), default=5, nullable=False)      # احتياطي طوارئ
    partner_pool_pct = Column(Numeric(5, 2), nullable=False)            # مثلاً 70%
    employee_pool_pct = Column(Numeric(5, 2), nullable=False)           # مثلاً 30%
    employee_distribution_method = Column(
        String(30), default="points", nullable=False
    )  # "points" | "salary_ratio" | "equal"
    effective_from = Column(Date, nullable=False)
    created_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    notes = Column(Text, nullable=True)

    # Relationships
    created_by_worker = relationship("Worker", foreign_keys=[created_by])


class ReserveAccount(Base):
    """رصيد احتياطي الطوارئ المتراكم."""
    __tablename__ = "reserve_account"

    id = Column(Integer, primary_key=True)
    period_id = Column(Integer, ForeignKey("financial_period.id"), nullable=False)
    distribution_id = Column(Integer, nullable=True)  # FK to ProfitDistributionMaster
    amount = Column(Numeric(12, 2), nullable=False)
    reason = Column(String(200), default="احتياطي طوارئ شهري")
    running_balance = Column(Numeric(14, 2), nullable=False)  # الرصيد التراكمي
    created_at = Column(DateTime, nullable=False)

    # Relationships
    period = relationship("FinancialPeriod")


class ProfitDistributionMaster(Base):
    """السجل الرئيسي لعملية توزيع أرباح."""
    __tablename__ = "profit_distribution_master"

    id = Column(Integer, primary_key=True)
    period_id = Column(Integer, ForeignKey("financial_period.id"), nullable=False)
    config_id = Column(Integer, ForeignKey("profit_allocation_config.id"), nullable=False)

    total_revenue = Column(Numeric(14, 2), nullable=False)
    total_cogs = Column(Numeric(14, 2), nullable=False)              # تكلفة البضاعة المباعة
    gross_profit = Column(Numeric(14, 2), nullable=False)
    total_salaries = Column(Numeric(12, 2), nullable=False)           # رواتب فعلية
    total_overhead = Column(Numeric(12, 2), nullable=False)           # أوفرهيد
    total_expenses = Column(Numeric(12, 2), nullable=False)           # مصاريف متفرقة
    total_depreciation = Column(Numeric(12, 2), default=0)            # إهلاك
    net_profit = Column(Numeric(14, 2), nullable=False)               # صافي الربح

    tax_amount = Column(Numeric(12, 2), default=0)                    # ضرائب
    reserve_amount = Column(Numeric(12, 2), default=0)                # احتياطي طوارئ
    distributable_profit = Column(Numeric(14, 2), nullable=False)     # الربح القابل للتوزيع

    partner_pool_amount = Column(Numeric(12, 2), nullable=False)      # صندوق الشركاء
    employee_pool_amount = Column(Numeric(12, 2), nullable=False)     # صندوق الموظفين
    total_points = Column(Numeric(10, 2), default=0)                  # إجمالي النقاط المعتمدة
    point_value = Column(Numeric(10, 4), default=0)                   # قيمة النقطة الواحدة

    total_deductions = Column(Numeric(12, 2), default=0)              # إجمالي السلف المستقطعة
    total_distributed = Column(Numeric(12, 2), nullable=False)        # المبلغ الفعلي الموزع

    approved_by = Column(Integer, ForeignKey("worker.id"), nullable=False)
    approved_at = Column(DateTime, nullable=False)
    notes = Column(Text, nullable=True)

    # Relationships
    details = relationship("ProfitDistributionDetail", back_populates="master")
    period = relationship("FinancialPeriod")
    config = relationship("ProfitAllocationConfig")
    approved_by_worker = relationship("Worker", foreign_keys=[approved_by])


class ProfitDistributionDetail(Base):
    """نصيب كل شخص في عملية التوزيع."""
    __tablename__ = "profit_distribution_detail"

    id = Column(Integer, primary_key=True)
    distribution_id = Column(Integer, ForeignKey("profit_distribution_master.id"), nullable=False)
    worker_id = Column(Integer, ForeignKey("worker.id"), nullable=False)
    partner_id = Column(Integer, ForeignKey("partner.id"), nullable=True)  # null لو موظف فقط
    cash_txn_id = Column(Integer, ForeignKey("cash_transaction.id"), nullable=True)

    partner_share = Column(Numeric(12, 2), default=0)       # نصيبه من صندوق الشركاء
    employee_points = Column(Numeric(8, 2), default=0)      # نقاطه هذا الشهر
    employee_share = Column(Numeric(12, 2), default=0)      # نصيبه من صندوق الموظفين
    gross_amount = Column(Numeric(12, 2), nullable=False)   # partner_share + employee_share
    deductions = Column(Numeric(12, 2), default=0)          # سلف مستقطعة
    net_amount = Column(Numeric(12, 2), nullable=False)     # = gross - deductions

    is_paid = Column(Boolean, default=False, nullable=False)
    paid_at = Column(DateTime, nullable=True)

    # Relationships
    master = relationship("ProfitDistributionMaster", back_populates="details")
    worker = relationship("Worker", foreign_keys=[worker_id])
    partner = relationship("Partner")
    cash_transaction = relationship("CashTransaction", foreign_keys=[cash_txn_id])
