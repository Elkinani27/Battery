"""Auth Router: Login endpoint with JWT tokens + Rate Limiting."""

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from collections import defaultdict
from datetime import datetime, timedelta

from app.core.database import get_db
from app.core.security import create_access_token, create_refresh_token, hash_password, verify_password, ALGORITHM
from app.core.config import get_settings
from jose import JWTError, jwt
from app.models.users import Worker
from app.schemas.auth import LoginRequest, TokenResponse, RefreshRequest
from app.utils.activity import log_activity

router = APIRouter()


# ── Rate Limiting ─────────────────────────────────────────
# In-memory tracker: {ip: [timestamp, ...]}
_login_attempts: dict[str, list[datetime]] = defaultdict(list)
_MAX_ATTEMPTS = 5
_WINDOW_SECONDS = 60


def _check_rate_limit(request: Request):
    """Block IPs that exceed login attempt limits."""
    client_ip = request.client.host if request.client else "unknown"
    now = datetime.utcnow()
    cutoff = now - timedelta(seconds=_WINDOW_SECONDS)

    # Clean old attempts
    _login_attempts[client_ip] = [
        t for t in _login_attempts[client_ip] if t > cutoff
    ]

    if len(_login_attempts[client_ip]) >= _MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"محاولات كثيرة — حاول بعد {_WINDOW_SECONDS} ثانية",
        )

    # Record this attempt
    _login_attempts[client_ip].append(now)


@router.post("/login", response_model=TokenResponse)
def login(req: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """Authenticate worker by username + PIN code."""
    # Rate limit check
    _check_rate_limit(request)

    worker = db.query(Worker).filter(Worker.username == req.username).first()
    if not worker:
        log_activity(db=db, worker_id=0, action="login_failed", entity_type="auth", new_value={"username": req.username, "reason": "user_not_found"})
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="اسم المستخدم أو كلمة المرور غير صحيحة",
        )
    if not worker.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="هذا الحساب معطّل",
        )

    # Support both plain PIN (legacy) and hashed PIN
    pin_valid = False
    is_legacy_pin = False
    if worker.pin_code.startswith("$2b$"):
        pin_valid = verify_password(req.pin_code, worker.pin_code)
    else:
        pin_valid = worker.pin_code == req.pin_code
        is_legacy_pin = True

    if not pin_valid:
        log_activity(db=db, worker_id=worker.id, action="login_failed", entity_type="auth", new_value={"username": req.username, "reason": "invalid_pin"})
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="اسم المستخدم أو كلمة المرور غير صحيحة",
        )

    # Auto-hash migration: convert legacy plain-text PIN to bcrypt
    if is_legacy_pin and pin_valid:
        worker.pin_code = hash_password(req.pin_code)
        db.commit()

    # Successful login — clear attempts for this IP
    client_ip = request.client.host if request.client else "unknown"
    
    # Create tokens
    access_token = create_access_token(data={"sub": str(worker.id)})
    refresh_token = create_refresh_token(data={"sub": str(worker.id)})

    # On success, clear attempts
    if client_ip in _login_attempts:
        del _login_attempts[client_ip]

    log_activity(db=db, worker_id=worker.id, action="login", entity_type="auth", new_value={"username": req.username})
    db.commit()

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "worker_id": worker.id,
        "name": worker.name,
        "role": worker.role.value if hasattr(worker.role, 'value') else str(worker.role),
    }

@router.post("/refresh", response_model=TokenResponse)
def refresh_token(req: RefreshRequest, db: Session = Depends(get_db)):
    """Issue a new access token using a valid refresh token."""
    settings = get_settings()
    try:
        payload = jwt.decode(req.refresh_token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="التوكن غير صالح أو منتهي")
            
        worker_id_str = payload.get("sub")
        if not worker_id_str:
            raise HTTPException(status_code=401, detail="التوكن غير صالح أو منتهي")
            
        worker_id = int(worker_id_str)
    except (JWTError, ValueError):
        raise HTTPException(status_code=401, detail="التوكن غير صالح أو منتهي")
        
    worker = db.query(Worker).filter(Worker.id == worker_id).first()
    if not worker or not worker.is_active:
        raise HTTPException(status_code=401, detail="المستخدم غير نشط")
        
    access_token = create_access_token(data={"sub": str(worker.id)})
    new_refresh_token = create_refresh_token(data={"sub": str(worker.id)})
    
    return {
        "access_token": access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer",
        "worker_id": worker.id,
        "name": worker.name,
        "role": worker.role.value if hasattr(worker.role, 'value') else str(worker.role),
    }
