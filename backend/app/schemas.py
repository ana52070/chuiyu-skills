"""Pydantic schemas for AI_with_me API."""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

SkillStatus = Literal["favorite", "learning", "planned"]

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def normalize_slug(value: str) -> str:
    slug = value.strip().lower()
    if not SLUG_RE.fullmatch(slug):
        raise ValueError("slug 必须是 kebab-case（仅小写字母、数字和连字符 -）")
    return slug


class SkillBase(BaseModel):
    slug: str = Field(..., min_length=1, max_length=100)
    name: str = Field(..., min_length=1, max_length=120)
    category: str = Field(default="general", min_length=1, max_length=60)
    status: SkillStatus = Field(default="learning")
    summary: str = Field(default="", max_length=500)
    description_md: str = Field(default="", max_length=50000)
    source_url: str = Field(default="", max_length=500)
    install_hint: str = Field(default="", max_length=500)
    tags: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("slug")
    @classmethod
    def _validate_slug(cls, v: str) -> str:
        return normalize_slug(v)

    @field_validator("name", "category", "summary", "source_url", "install_hint")
    @classmethod
    def _strip_text(cls, v: str) -> str:
        return v.strip()

    @field_validator("source_url")
    @classmethod
    def _validate_url(cls, v: str) -> str:
        if not v:
            return ""
        low = v.lower()
        if not (low.startswith("http://") or low.startswith("https://")):
            raise ValueError("source_url 必须以 http:// 或 https:// 开头")
        return v


class SkillCreate(SkillBase):
    pass


class SkillUpdate(BaseModel):
    slug: str | None = Field(default=None, min_length=1, max_length=100)
    name: str | None = Field(default=None, min_length=1, max_length=120)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    status: SkillStatus | None = None
    summary: str | None = Field(default=None, max_length=500)
    description_md: str | None = Field(default=None, max_length=50000)
    source_url: str | None = Field(default=None, max_length=500)
    install_hint: str | None = Field(default=None, max_length=500)
    tags: list[str] | None = Field(default=None, max_length=20)

    @field_validator("slug")
    @classmethod
    def _validate_slug(cls, v: str | None) -> str | None:
        return None if v is None else normalize_slug(v)

    @field_validator("name", "category", "summary", "source_url", "install_hint")
    @classmethod
    def _strip_text(cls, v: str | None) -> str | None:
        return None if v is None else v.strip()

    @field_validator("source_url")
    @classmethod
    def _validate_url(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return v
        low = v.lower()
        if not (low.startswith("http://") or low.startswith("https://")):
            raise ValueError("source_url 必须以 http:// 或 https:// 开头")
        return v


class SkillOut(SkillBase):
    id: int
    created_at: str
    updated_at: str


class TermBase(BaseModel):
    slug: str = Field(..., min_length=1, max_length=100)
    term: str = Field(..., min_length=1, max_length=120)
    en_term: str = Field(default="", max_length=160)
    category: str = Field(default="LLM 基础", min_length=1, max_length=60)
    plain_explanation: str = Field(default="", max_length=2000)
    deep_dive_md: str = Field(default="", max_length=50000)
    demo_html: str = Field(default="", max_length=200000)
    tags: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("slug")
    @classmethod
    def _validate_slug(cls, v: str) -> str:
        return normalize_slug(v)

    @field_validator("term", "en_term", "category", "plain_explanation")
    @classmethod
    def _strip_text(cls, v: str) -> str:
        return v.strip()


class TermCreate(TermBase):
    pass


class TermUpdate(BaseModel):
    slug: str | None = Field(default=None, min_length=1, max_length=100)
    term: str | None = Field(default=None, min_length=1, max_length=120)
    en_term: str | None = Field(default=None, max_length=160)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    plain_explanation: str | None = Field(default=None, max_length=2000)
    deep_dive_md: str | None = Field(default=None, max_length=50000)
    demo_html: str | None = Field(default=None, max_length=200000)
    tags: list[str] | None = Field(default=None, max_length=20)

    @field_validator("slug")
    @classmethod
    def _validate_slug(cls, v: str | None) -> str | None:
        return None if v is None else normalize_slug(v)

    @field_validator("term", "en_term", "category", "plain_explanation")
    @classmethod
    def _strip_text(cls, v: str | None) -> str | None:
        return None if v is None else v.strip()


class TermOut(TermBase):
    id: int
    created_at: str
    updated_at: str


class StatsOut(BaseModel):
    skills_total: int
    skills_by_status: dict[str, int]
    skill_categories: list[str]
    terms_total: int
    terms_with_demo: int
    term_categories: list[str]
