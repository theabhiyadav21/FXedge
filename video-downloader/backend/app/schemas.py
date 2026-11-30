from typing import Literal

from pydantic import BaseModel, Field, field_validator

from .url_guard import validate_source_url

Quality = Literal["best", "1080", "720", "480", "360"]
Mode = Literal["video", "audio"]


class ProbeRequest(BaseModel):
    url: str = Field(min_length=8, max_length=2048)

    @field_validator("url")
    @classmethod
    def check_url(cls, value: str) -> str:
        return validate_source_url(value)


class JobCreate(BaseModel):
    url: str = Field(min_length=8, max_length=2048)
    mode: Mode = "video"
    quality: Quality = "best"

    @field_validator("url")
    @classmethod
    def check_url(cls, value: str) -> str:
        return validate_source_url(value)


class JobView(BaseModel):
    id: str
    url: str
    mode: str
    quality: str
    status: str
    percent: float
    speed: float | None = None
    eta: int | None = None
    title: str | None = None
    thumbnail: str | None = None
    filename: str | None = None
    filesize: int | None = None
    error: str | None = None
    created_at: float
    updated_at: float
