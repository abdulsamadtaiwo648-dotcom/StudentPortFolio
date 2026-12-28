from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Category = Literal["Personal action", "Household", "Work", "Health", "Shopping", "Note"]
Source = Literal["voice", "text"]
ActionStatus = Literal["pending", "done"]


class ActionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=200)
    due_at: datetime | None = None
    hazard: bool = False

    @field_validator("title")
    @classmethod
    def title_not_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("title must not be blank")
        return stripped

    @field_validator("due_at")
    @classmethod
    def due_must_have_timezone(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.tzinfo is None:
            raise ValueError("due_at must include a timezone offset")
        return value


class MemoryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=2000)
    category: Category
    source: Source
    entities: list[str] = Field(default_factory=list, max_length=20)
    created_at: datetime
    action: ActionIn | None = None

    @field_validator("text")
    @classmethod
    def text_not_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("text must not be blank")
        return stripped

    @field_validator("entities")
    @classmethod
    def entities_are_short(cls, value: list[str]) -> list[str]:
        cleaned = [item.strip() for item in value if item.strip()]
        if any(len(item) > 80 for item in cleaned):
            raise ValueError("each entity must be 80 characters or fewer")
        return cleaned

    @field_validator("created_at")
    @classmethod
    def created_must_have_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            raise ValueError("created_at must include a timezone offset")
        return value


class ActionOut(BaseModel):
    id: str
    title: str
    due_at: datetime | None
    status: ActionStatus
    hazard: bool


class MemoryOut(BaseModel):
    id: str
    text: str
    category: Category
    source: Source
    entities: list[str]
    created_at: datetime
    action: ActionOut | None


class SearchOut(BaseModel):
    query: str
    description: str
    results: list[MemoryOut]
