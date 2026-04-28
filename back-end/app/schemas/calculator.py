"""Calculator Schemas"""
from pydantic import BaseModel, field_validator, Field
from typing import Optional


class CalculatorInput(BaseModel):
    target_voltage: float = Field(..., gt=0)
    target_capacity_ah: float = Field(..., gt=0)
    chemistry: str
    target_current_a: float | None = Field(None, gt=0, description="التيار المسحوب الخاص بالتطبيق (اختياري)")

    @field_validator("chemistry")
    @classmethod
    def validate_chemistry(cls, v):
        allowed = ["li_ion", "lifepo4", "lto"]
        if v not in allowed:
            raise ValueError(f"الكيمياء يجب أن تكون: {', '.join(allowed)}")
        return v

    @field_validator("target_voltage")
    @classmethod
    def validate_voltage(cls, v):
        if v <= 0:
            raise ValueError("الفولت يجب أن يكون أكبر من صفر")
        return v

    @field_validator("target_capacity_ah")
    @classmethod
    def validate_capacity(cls, v):
        if v <= 0:
            raise ValueError("السعة يجب أن تكون أكبر من صفر")
        return v


class PricingInput(BaseModel):
    total_cost: float
    profit_type: str  # "percent" or "amount"
    profit_value: float

    @field_validator("profit_type")
    @classmethod
    def validate_type(cls, v):
        if v not in ("percent", "amount"):
            raise ValueError("نوع الربح: percent أو amount")
        return v
