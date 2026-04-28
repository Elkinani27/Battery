from collections import defaultdict, deque
from time import monotonic

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse as _RateLimitJSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from app.core.config import get_settings

settings = get_settings()

# ── Hide Swagger/ReDoc in production ──────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    description="Odra — نظام إدارة ورشة تجميع وصيانة بطاريات الليثيوم",
    version="1.0.0",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
)


# ── Global Exception Handlers ────────────────────────────
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
import traceback

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Catch all unhandled exceptions and return a clean Arabic error."""
    if settings.DEBUG:
        traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"detail": "حدث خطأ غير متوقع — يرجى المحاولة لاحقاً أو التواصل مع الدعم"},
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Return clean validation errors in Arabic."""
    errors = []
    for err in exc.errors():
        field = " → ".join(str(loc) for loc in err.get("loc", []))
        errors.append(f"{field}: {err.get('msg', 'خطأ في البيانات')}")
    return JSONResponse(
        status_code=422,
        content={"detail": errors},
    )


# ── Security Headers Middleware ───────────────────────────
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Adds security headers to every response to mitigate common web attacks."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        # HSTS in production
        if not settings.DEBUG:
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        # Don't cache API responses
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
        return response


# ── Global Rate Limiter (per IP, per minute) ─────────────
class RateLimitMiddleware(BaseHTTPMiddleware):
    """Throttle /api/* requests per client IP. The login endpoint has its own
    stricter limit in app.routers.auth and is excluded here to avoid double counting.

    Note: in-memory only; behind multiple workers/processes this is per-worker,
    not global. For multi-process deployments use Redis-backed limits.
    """

    def __init__(self, app, max_per_minute: int):
        super().__init__(app)
        self.max_per_minute = max_per_minute
        self.window_seconds = 60.0
        self._hits: dict[str, deque] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        # Only rate-limit API traffic; skip the login endpoint (handled in auth router).
        if not path.startswith("/api/") or path.startswith("/api/auth/login"):
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = monotonic()
        cutoff = now - self.window_seconds
        bucket = self._hits[client_ip]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()

        if len(bucket) >= self.max_per_minute:
            retry_after = max(1, int(self.window_seconds - (now - bucket[0])))
            return _RateLimitJSONResponse(
                status_code=429,
                content={"detail": "تم تجاوز الحد المسموح من الطلبات — حاول مرة أخرى بعد قليل"},
                headers={"Retry-After": str(retry_after)},
            )

        bucket.append(now)
        return await call_next(request)


app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware, max_per_minute=settings.RATE_LIMIT_PER_MINUTE)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"],
)


# ── Register Routers ──────────────────────────────────────
from app.routers import (
    auth, dashboard, inventory, orders, customers,
    finance, partners, distribution, tasks, settings_router,
    suppliers, fixed_assets, points, invoices, calculator, activity,
    warranty, equipment, qa, templates
)

app.include_router(auth.router,             prefix="/api/auth",                 tags=["auth"])
app.include_router(dashboard.router,         prefix="/api/dashboard",            tags=["dashboard"])
app.include_router(inventory.router,         prefix="/api/inventory",            tags=["inventory"])
app.include_router(orders.router,            prefix="/api/orders",               tags=["orders"])
app.include_router(customers.router,         prefix="/api/customers",            tags=["customers"])
app.include_router(finance.router,           prefix="/api/finance",              tags=["finance"])
app.include_router(partners.router,          prefix="/api/finance/partners",     tags=["partners"])
app.include_router(distribution.router,      prefix="/api/finance/distribution", tags=["distribution"])
app.include_router(tasks.router,             prefix="/api/tasks",                tags=["tasks"])
app.include_router(settings_router.router,   prefix="/api/settings",             tags=["settings"])
app.include_router(suppliers.router,          prefix="/api/suppliers",            tags=["suppliers"])
app.include_router(fixed_assets.router,       prefix="/api/fixed-assets",         tags=["fixed_assets"])
app.include_router(points.router,             prefix="/api/points",               tags=["points"])
app.include_router(invoices.router,           prefix="/api/invoices",             tags=["invoices"])
app.include_router(calculator.router,         prefix="/api",                      tags=["calculator"])
app.include_router(activity.router,           prefix="/api/activity",             tags=["activity"])
app.include_router(warranty.router,           prefix="/api/warranty",             tags=["warranty"])
app.include_router(equipment.router,          prefix="/api/equipment",            tags=["equipment"])
app.include_router(qa.router,                 prefix="/api/qa",                   tags=["qa"])
app.include_router(templates.router,          prefix="/api/templates",            tags=["templates"])

@app.get("/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME}

