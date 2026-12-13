from __future__ import annotations

from pydantic import EmailStr, Field

from app.core.permissions import UserRole
from app.schemas.common import StrictSchema


class LoginRequest(StrictSchema):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)
    captcha_token: str | None = Field(default=None, max_length=2048)


class BusinessSummary(StrictSchema):
    id: str
    name: str
    currency: str = "INR"


class MeUserOut(StrictSchema):
    id: str
    full_name: str
    role: UserRole
    is_active: bool


class MeResponse(StrictSchema):
    user: MeUserOut
    business: BusinessSummary | None
    permissions: list[str]
    landing_path: str


class LoginSuccessResponse(StrictSchema):
    access_token: str
    refresh_token: str
    expires_in: int
    trusted_device_token: str
    user: MeUserOut
    business: BusinessSummary | None
    permissions: list[str]
    landing_path: str


class RefreshRequest(StrictSchema):
    refresh_token: str = Field(min_length=10, max_length=4096)


class RefreshResponse(StrictSchema):
    access_token: str
    refresh_token: str
    expires_in: int
    user: MeUserOut
    business: BusinessSummary | None
    permissions: list[str]
    landing_path: str


class ForgotPasswordRequest(StrictSchema):
    email: EmailStr
    captcha_token: str | None = Field(default=None, max_length=2048)


class GenericMessageResponse(StrictSchema):
    message: str


class ResetPasswordRequest(StrictSchema):
    access_token: str = Field(min_length=10, max_length=4096)
    new_password: str = Field(min_length=8, max_length=256)


class ChangePasswordRequest(StrictSchema):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=8, max_length=256)


class OnboardingRequest(StrictSchema):
    business_name: str = Field(min_length=2, max_length=120)
    owner_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=30)
    currency: str = Field(default="INR", pattern="^(INR|USD|EUR|GBP)$")


class OnboardingResponse(StrictSchema):
    business_id: str
    business_name: str
    role: UserRole
    landing_path: str
