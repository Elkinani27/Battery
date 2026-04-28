"""Schemas for Authentication."""

from pydantic import BaseModel


class LoginRequest(BaseModel):
    username: str
    pin_code: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    worker_id: int
    name: str
    role: str

class RefreshRequest(BaseModel):
    refresh_token: str
