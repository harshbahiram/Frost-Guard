"""Farmer input and stored records. Keep locations decimal for DynamoDB."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator, model_validator

Label = Annotated[str, Field(min_length=1, max_length=60)]


class FarmerRegistration(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)

    name: Label
    village: Label
    language: Literal["en", "hi", "mr"]
    latitude: Decimal = Field(ge=-90, le=90, decimal_places=6)
    longitude: Decimal = Field(ge=-180, le=180, decimal_places=6)
    crops: list[Label] = Field(default_factory=list, max_length=20)
    livestock: list[Label] = Field(default_factory=list, max_length=20)
    consent: StrictBool
    alerts_enabled: StrictBool = True
    minimum_risk: Literal["Medium", "High"] = "Medium"
    voice_alerts: StrictBool = True
    ai_alerts: StrictBool = False
    email_alerts: StrictBool = False

    @field_validator("consent")
    @classmethod
    def require_consent(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Consent is required to store your profile and send web alerts.")
        return value

    @field_validator("crops", "livestock")
    @classmethod
    def unique_labels(cls, values: list[str]) -> list[str]:
        return list(dict.fromkeys(v.lower() for v in values))

    @model_validator(mode="after")
    def check_farm(self):
        if not self.crops and not self.livestock:
            raise ValueError("Add at least one crop or livestock type.")
        return self


class FarmerProfile(FarmerRegistration):
    farmer_id: str
    contact_channel: Literal["web"] = "web"
    consent_at: datetime
    created_at: datetime
