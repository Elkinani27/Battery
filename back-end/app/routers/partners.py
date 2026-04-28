"""Partners Router — 6 عمليات مالية كاملة.

POST /partners/{id}/capital         → ضخ رأس مال → CashTxn IN → recalc shares
POST /partners/{id}/reduce-capital  → تقليل      → CashTxn OUT → recalc shares
POST /partners/{id}/salary          → راتب شهري  → CashTxn OUT (مصروف تشغيلي)
POST /partners/{id}/personal        → سحب شخصي   → CashTxn OUT (contra-equity)
POST /partners/{id}/advance         → سلفة        → CashTxn OUT (تُسوّى من أرباح)
GET  /partners/{id}/statement       → كشف حساب كامل
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import date, datetime
from decimal import Decimal

from app.core.database import get_db
from app.models.finance import (
    Partner, CapitalContribution, PartnerWithdrawal, FinancialPeriod,
    CashTransaction, PeriodStatus, TxnDirection, TxnMethod,
    WithdrawalType, CapitalReduction,
)
from app.schemas.partners import (
    PartnerCreate, PartnerUpdate, PartnerResponse, PartnerBalanceResponse,
    CapitalContributionCreate, CapitalContributionResponse,
    CapitalReductionCreate, CapitalReductionResponse,
    PartnerWithdrawalCreate, PartnerWithdrawalResponse,
)
from app.core.security import get_current_user, require_role
from app.models.users import WorkerRole
from app.utils.activity import log_activity

router = APIRouter()


# ── Helpers ────────────────────────────────────────────────
def _get_current_period(db: Session) -> FinancialPeriod:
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
        db.commit()
        db.refresh(period)
    return period


def _recalculate_shares(db: Session):
    """إعادة حساب نسبة كل شريك تلقائياً بناءً على total_invested.

    Stays inside the caller's transaction (uses flush, not commit). The caller
    is responsible for committing so audit log + share update succeed atomically.
    """
    partners = db.query(Partner).filter(Partner.is_active == True).all()
    total = sum(p.total_invested for p in partners)
    if total > 0:
        for p in partners:
            p.share_pct = (p.total_invested / total) * 100
    db.flush()


def _get_partner_or_404(partner_id: int, db: Session) -> Partner:
    partner = db.query(Partner).filter(Partner.id == partner_id).first()
    if not partner:
        raise HTTPException(status_code=404, detail="Partner not found")
    return partner


# ══════════════════════════════════════════════════════════
#  CRUD
# ══════════════════════════════════════════════════════════
@router.get("/", response_model=List[PartnerResponse])
def get_partners(active_only: bool = True, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    q = db.query(Partner)
    if active_only:
        q = q.filter(Partner.is_active == True)
    return q.all()


@router.post("/", response_model=PartnerResponse, status_code=status.HTTP_201_CREATED)
def create_partner(
    partner_in: PartnerCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    db_partner = Partner(**partner_in.model_dump())
    db.add(db_partner)
    db.flush()
    # Recalculate if they contributed capital
    if db_partner.total_invested > 0:
        _recalculate_shares(db)
    log_activity(db=db, worker_id=current_user.id, action="create", entity_type="partner", entity_id=db_partner.id, new_value={"name": db_partner.name})
    db.commit()
    db.refresh(db_partner)
    return db_partner


@router.get("/{partner_id}", response_model=PartnerResponse)
def get_partner(partner_id: int, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    return _get_partner_or_404(partner_id, db)


@router.put("/{partner_id}", response_model=PartnerResponse)
def update_partner(
    partner_id: int,
    partner_in: PartnerUpdate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    partner = _get_partner_or_404(partner_id, db)
    update_data = partner_in.model_dump(exclude_unset=True)
    # Don't allow manual share_pct changes — it's auto-calculated
    update_data.pop("share_pct", None)
    for key, value in update_data.items():
        setattr(partner, key, value)
    db.commit()
    db.refresh(partner)
    return partner


@router.delete("/{partner_id}")
def deactivate_partner(
    partner_id: int,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    partner = _get_partner_or_404(partner_id, db)
    partner.is_active = False
    db.commit()
    return {"message": "Partner deactivated successfully"}


# ══════════════════════════════════════════════════════════
#  ① ضخ رأس مال
# ══════════════════════════════════════════════════════════
@router.post("/{partner_id}/capital", response_model=CapitalContributionResponse, status_code=201)
def inject_capital(
    partner_id: int,
    data: CapitalContributionCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """ضخ رأس مال → CashTxn IN → recalc shares."""
    partner = _get_partner_or_404(partner_id, db)
    period = _get_current_period(db)
    now = datetime.utcnow()

    # Cash IN
    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.in_,
        category="capital_injection",
        amount=data.amount,
        method=data.method,
        ref_type="capital_contribution",
        description=f"ضخ رأس مال: {partner.name}",
        txn_date=data.contribution_date,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn)
    db.flush()

    contrib = CapitalContribution(
        partner_id=partner_id,
        cash_txn_id=txn.id,
        recorded_by=current_user.id,
        amount=data.amount,
        description=data.notes,
        contribution_date=data.contribution_date,
    )
    db.add(contrib)

    # Update partner
    partner.total_invested += data.amount

    # Recalculate shares (still in same transaction)
    _recalculate_shares(db)
    log_activity(db=db, worker_id=current_user.id, action="capital_injection", entity_type="partner", entity_id=partner_id, new_value={"amount": float(data.amount), "name": partner.name})
    db.commit()
    db.refresh(contrib)
    return contrib


# ══════════════════════════════════════════════════════════
#  ② تقليل رأس المال
# ══════════════════════════════════════════════════════════
@router.post("/{partner_id}/reduce-capital", response_model=CapitalReductionResponse, status_code=201)
def reduce_capital(
    partner_id: int,
    data: CapitalReductionCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """تقليل رسمي لرأس المال → CashTxn OUT → recalc shares."""
    partner = _get_partner_or_404(partner_id, db)

    if data.amount > partner.total_invested:
        raise HTTPException(status_code=400, detail="Reduction amount exceeds total invested")

    period = _get_current_period(db)
    now = datetime.utcnow()

    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category="capital_reduction",
        amount=data.amount,
        method=data.method,
        ref_type="capital_reduction",
        description=f"تقليل رأس مال: {partner.name} — {data.reason or ''}",
        txn_date=data.reduction_date,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn)
    db.flush()

    reduction = CapitalReduction(
        partner_id=partner_id,
        cash_txn_id=txn.id,
        recorded_by=current_user.id,
        amount=data.amount,
        reason=data.reason,
        reduction_date=data.reduction_date,
    )
    db.add(reduction)

    partner.total_invested -= data.amount

    _recalculate_shares(db)
    log_activity(db=db, worker_id=current_user.id, action="capital_reduction", entity_type="partner", entity_id=partner_id, new_value={"amount": float(data.amount), "name": partner.name, "reason": data.reason})
    db.commit()
    db.refresh(reduction)
    return reduction


# ══════════════════════════════════════════════════════════
#  ③ راتب شهري (مصروف تشغيلي)
# ══════════════════════════════════════════════════════════
@router.post("/{partner_id}/salary", response_model=PartnerWithdrawalResponse, status_code=201)
def pay_salary(
    partner_id: int,
    data: PartnerWithdrawalCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """راتب شهري → CashTxn OUT → type=salary (مصروف تشغيلي يُخصم من الربح)."""
    partner = _get_partner_or_404(partner_id, db)
    period = _get_current_period(db)
    now = datetime.utcnow()

    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category="salary",
        amount=data.amount,
        method=data.method,
        ref_type="partner_salary",
        ref_id=partner_id,
        description=f"راتب شهري: {partner.name}",
        txn_date=data.withdrawal_date,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn)
    db.flush()

    withdrawal = PartnerWithdrawal(
        partner_id=partner_id,
        cash_txn_id=txn.id,
        period_id=period.id,
        amount=data.amount,
        type=WithdrawalType.salary,
        approved_by=current_user.id,
        notes=data.notes,
        withdrawal_date=data.withdrawal_date,
    )
    db.add(withdrawal)

    partner.total_withdrawn += data.amount
    log_activity(db=db, worker_id=current_user.id, action="salary", entity_type="partner", entity_id=partner_id, new_value={"amount": float(data.amount), "name": partner.name})
    db.commit()
    db.refresh(withdrawal)
    return withdrawal


# ══════════════════════════════════════════════════════════
#  ④ سحب شخصي (Drawings — contra-equity)
# ══════════════════════════════════════════════════════════
@router.post("/{partner_id}/personal", response_model=PartnerWithdrawalResponse, status_code=201)
def personal_withdrawal(
    partner_id: int,
    data: PartnerWithdrawalCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """سحب شخصي → CashTxn OUT → type=personal (يُخصم من حقوق الملكية مباشرة)."""
    partner = _get_partner_or_404(partner_id, db)
    period = _get_current_period(db)
    now = datetime.utcnow()

    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category="personal_drawing",
        amount=data.amount,
        method=data.method,
        ref_type="partner_personal",
        ref_id=partner_id,
        description=f"سحب شخصي: {partner.name}",
        txn_date=data.withdrawal_date,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn)
    db.flush()

    withdrawal = PartnerWithdrawal(
        partner_id=partner_id,
        cash_txn_id=txn.id,
        period_id=period.id,
        amount=data.amount,
        type=WithdrawalType.personal,
        approved_by=current_user.id,
        notes=data.notes,
        withdrawal_date=data.withdrawal_date,
    )
    db.add(withdrawal)

    partner.total_withdrawn += data.amount
    log_activity(db=db, worker_id=current_user.id, action="personal_withdrawal", entity_type="partner", entity_id=partner_id, new_value={"amount": float(data.amount), "name": partner.name})
    db.commit()
    db.refresh(withdrawal)
    return withdrawal


# ══════════════════════════════════════════════════════════
#  ⑤ سلفة (تُسوّى تلقائياً من أرباح)
# ══════════════════════════════════════════════════════════
@router.post("/{partner_id}/advance", response_model=PartnerWithdrawalResponse, status_code=201)
def advance_withdrawal(
    partner_id: int,
    data: PartnerWithdrawalCreate,
    db: Session = Depends(get_db),
    current_user=require_role(WorkerRole.admin),
):
    """سلفة → CashTxn OUT → type=advance (تظل معلقة حتى يتم استقطاعها من التوزيع)."""
    partner = _get_partner_or_404(partner_id, db)
    period = _get_current_period(db)
    now = datetime.utcnow()

    txn = CashTransaction(
        period_id=period.id,
        direction=TxnDirection.out,
        category="advance",
        amount=data.amount,
        method=data.method,
        ref_type="partner_advance",
        ref_id=partner_id,
        description=f"سلفة: {partner.name}",
        txn_date=data.withdrawal_date,
        recorded_by=current_user.id,
        created_at=now,
    )
    db.add(txn)
    db.flush()

    withdrawal = PartnerWithdrawal(
        partner_id=partner_id,
        cash_txn_id=txn.id,
        period_id=period.id,
        amount=data.amount,
        type=WithdrawalType.advance,
        approved_by=current_user.id,
        notes=data.notes,
        withdrawal_date=data.withdrawal_date,
        is_settled=False,   # will be settled in distribution
    )
    db.add(withdrawal)

    partner.total_withdrawn += data.amount
    log_activity(db=db, worker_id=current_user.id, action="advance", entity_type="partner", entity_id=partner_id, new_value={"amount": float(data.amount), "name": partner.name})
    db.commit()
    db.refresh(withdrawal)
    return withdrawal


# ══════════════════════════════════════════════════════════
#  ⑥ كشف حساب كامل
# ══════════════════════════════════════════════════════════
@router.get("/{partner_id}/statement")
def get_partner_statement(partner_id: int, db: Session = Depends(get_db), current_user = require_role(WorkerRole.admin)):
    """كشف حساب شامل: رأس المال + السحوبات + السلف + الأرباح."""
    partner = _get_partner_or_404(partner_id, db)

    # Capital contributions
    contributions = db.query(CapitalContribution).filter(
        CapitalContribution.partner_id == partner_id
    ).all()

    # Capital reductions
    reductions = db.query(CapitalReduction).filter(
        CapitalReduction.partner_id == partner_id
    ).all()

    # All withdrawals (excluding salaries, which are now handled globally)
    withdrawals = db.query(PartnerWithdrawal).filter(
        PartnerWithdrawal.partner_id == partner_id,
        PartnerWithdrawal.type != WithdrawalType.salary,
    ).all()

    # Unsettled advances
    unsettled_advances = [w for w in withdrawals if w.type == WithdrawalType.advance and not w.is_settled]
    total_unsettled = sum(w.amount for w in unsettled_advances)

    # Summary by type
    personal_total = sum(w.amount for w in withdrawals if w.type == WithdrawalType.personal)
    advance_total = sum(w.amount for w in withdrawals if w.type == WithdrawalType.advance)
    profit_share_total = sum(w.amount for w in withdrawals if w.type == WithdrawalType.profit_share)

    capital_txns = []
    for c in contributions:
        capital_txns.append({"amount": float(c.amount), "contribution_date": str(c.contribution_date), "notes": c.description or "إيداع"})
    for r in reductions:
        capital_txns.append({"amount": float(-r.amount), "contribution_date": str(r.reduction_date), "notes": r.reason or "تخفيض"})

    capital_txns.sort(key=lambda x: x["contribution_date"], reverse=True)

    return {
        "name": partner.name,
        "total_invested": float(partner.total_invested),
        "accumulated_profits": float(getattr(partner, 'retained_earnings', getattr(partner, 'total_withdrawn', 0))),
        "partner": {
            "id": partner.id,
            "name": partner.name,
            "share_pct": float(partner.share_pct),
            "total_invested": float(partner.total_invested),
            "total_withdrawn": float(partner.total_withdrawn),
        },
        "capital_transactions": capital_txns,
        "withdrawals": [
            {
                "withdrawal_date": str(w.withdrawal_date),
                "type": w.type.value,
                "amount": float(w.amount),
                "is_settled": w.is_settled,
                "notes": w.notes or ""
            } for w in withdrawals
        ],
        "withdrawals_summary": {
            "personal": float(personal_total),
            "advance": float(advance_total),
            "profit_share": float(profit_share_total),
        },
        "unsettled_advances": {
            "count": len(unsettled_advances),
            "total": float(total_unsettled),
        },
    }
