"""
Financial Utilities — Centralized helpers for Double-Entry Accounting.
All financial operations (cash in/out, supplier ledger) go through here.
This eliminates circular imports and ensures consistency.
"""

from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import date, datetime
from decimal import Decimal

from app.models.finance import (
    FinancialPeriod, CashTransaction, PeriodStatus, TxnDirection, TxnMethod,
)
from app.models.supply_chain import SupplierLedger, LedgerDirection


# ══════════════════════════════════════════════════════════
#  Period Management
# ══════════════════════════════════════════════════════════
def get_or_create_current_period(db: Session) -> FinancialPeriod:
    """Alias for ``get_current_period`` — the canonical name."""
    return get_current_period(db)


def get_current_period(db: Session) -> FinancialPeriod:
    """Get or auto-create the current month's financial period."""
    today = date.today()
    period = db.query(FinancialPeriod).filter(
        FinancialPeriod.start_date <= today,
        FinancialPeriod.end_date >= today,
    ).first()
    if not period:
        first_day = today.replace(day=1)
        if today.month == 12:
            last_day = today.replace(year=today.year + 1, month=1, day=1)
        else:
            last_day = today.replace(month=today.month + 1, day=1)
        period = FinancialPeriod(
            period_label=today.strftime("%Y-%m"),
            start_date=first_day,
            end_date=last_day,
            status=PeriodStatus.open,
        )
        db.add(period)
        db.flush()
    return period


# ══════════════════════════════════════════════════════════
#  Cash Transaction Helpers
# ══════════════════════════════════════════════════════════
def record_cash_in(
    db: Session,
    amount: Decimal,
    method: str,
    category: str,
    recorded_by: int,
    ref_type: str = None,
    ref_id: int = None,
    description: str = None,
    txn_date: date = None,
) -> CashTransaction:
    """Record money coming IN to the drawer/wallet."""
    period = get_current_period(db)
    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.in_,
        category=category,
        amount=amount,
        method=method or "cash",
        ref_type=ref_type,
        ref_id=ref_id,
        description=description,
        txn_date=txn_date or date.today(),
        recorded_by=recorded_by,
        created_at=datetime.utcnow(),
    )
    db.add(txn)
    db.flush()
    return txn


def record_cash_out(
    db: Session,
    amount: Decimal,
    method: str,
    category: str,
    recorded_by: int,
    ref_type: str = None,
    ref_id: int = None,
    description: str = None,
    txn_date: date = None,
) -> CashTransaction:
    """Record money going OUT from the drawer/wallet."""
    period = get_current_period(db)
    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category=category,
        amount=amount,
        method=method or "cash",
        ref_type=ref_type,
        ref_id=ref_id,
        description=description,
        txn_date=txn_date or date.today(),
        recorded_by=recorded_by,
        created_at=datetime.utcnow(),
    )
    db.add(txn)
    db.flush()
    return txn


# ══════════════════════════════════════════════════════════
#  Supplier Ledger Helpers
# ══════════════════════════════════════════════════════════
def get_supplier_balance(db: Session, supplier_id: int) -> Decimal:
    """Calculate the current balance owed to a supplier.
    debit = we owe them more (purchases on credit)
    credit = we paid them (reducing debt)
    balance = sum(debit) - sum(credit)  → positive means we owe them
    """
    debits = db.query(func.sum(SupplierLedger.amount)).filter(
        SupplierLedger.supplier_id == supplier_id,
        SupplierLedger.direction == LedgerDirection.debit,
    ).scalar() or Decimal("0.0")
    credits = db.query(func.sum(SupplierLedger.amount)).filter(
        SupplierLedger.supplier_id == supplier_id,
        SupplierLedger.direction == LedgerDirection.credit,
    ).scalar() or Decimal("0.0")
    return debits - credits


def record_supplier_debit(
    db: Session,
    supplier_id: int,
    amount: Decimal,
    recorded_by: int,
    ref_type: str = None,
    ref_id: int = None,
    cash_txn_id: int = None,
    notes: str = None,
    txn_date: date = None,
) -> SupplierLedger:
    """Record a DEBIT on the supplier ledger (we owe them more — e.g. credit purchase)."""
    balance_after = get_supplier_balance(db, supplier_id) + amount
    entry = SupplierLedger(
        supplier_id=supplier_id,
        direction=LedgerDirection.debit,
        amount=amount,
        cash_txn_id=cash_txn_id,
        ref_type=ref_type,
        ref_id=ref_id,
        balance_after=balance_after,
        notes=notes,
        txn_date=txn_date or date.today(),
        recorded_by=recorded_by,
    )
    db.add(entry)
    db.flush()
    return entry


def record_supplier_credit(
    db: Session,
    supplier_id: int,
    amount: Decimal,
    recorded_by: int,
    cash_txn_id: int = None,
    ref_type: str = "payment",
    ref_id: int = None,
    notes: str = None,
    txn_date: date = None,
) -> SupplierLedger:
    """Record a CREDIT on the supplier ledger (we paid them — reducing debt)."""
    balance_after = get_supplier_balance(db, supplier_id) - amount
    entry = SupplierLedger(
        supplier_id=supplier_id,
        direction=LedgerDirection.credit,
        amount=amount,
        cash_txn_id=cash_txn_id,
        ref_type=ref_type,
        ref_id=ref_id,
        balance_after=balance_after,
        notes=notes,
        txn_date=txn_date or date.today(),
        recorded_by=recorded_by,
    )
    db.add(entry)
    db.flush()
    return entry
