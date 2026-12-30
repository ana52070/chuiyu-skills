"""API smoke tests for AI_with_me."""

from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "test.db"
    monkeypatch.setenv("DB_PATH", str(db_path))
    monkeypatch.setenv("ADMIN_TOKEN", "test-secret-token")
    monkeypatch.setenv("SEED_ON_EMPTY", "true")

    from backend.app.main import app

    with TestClient(app) as c:
        yield c


def _auth_headers(token: str = "test-secret-token") -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_health_and_seed_data(client: TestClient) -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    stats = client.get("/api/stats").json()
    assert stats["skills_total"] >= 1
    assert stats["terms_total"] >= 3
    assert stats["terms_with_demo"] >= 3


def test_write_requires_valid_token(client: TestClient) -> None:
    payload = {"slug": "unauth-skill", "name": "Unauth", "status": "learning"}
    assert client.post("/api/skills", json=payload).status_code == 401
    assert client.post("/api/skills", json=payload, headers=_auth_headers("wrong")).status_code == 401
    assert client.get("/api/auth/verify", headers=_auth_headers()).status_code == 200


def test_write_fails_closed_when_token_unset(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DB_PATH", str(tmp_path / "closed.db"))
    monkeypatch.setenv("ADMIN_TOKEN", "")
    monkeypatch.setenv("SEED_ON_EMPTY", "false")

    from backend.app.main import app

    with TestClient(app) as c:
        res = c.post(
            "/api/skills",
            json={"slug": "x-skill", "name": "X"},
            headers=_auth_headers("anything"),
        )
        assert res.status_code == 503


def test_skills_crud_and_filter(client: TestClient) -> None:
    create_res = client.post(
        "/api/skills",
        json={
            "slug": "test-driven-dev",
            "name": "TDD 测试驱动开发",
            "category": "工程实践",
            "status": "learning",
            "summary": "先写失败测试再实现功能",
            "description_md": "## 说明\n\n红-绿-重构。",
            "source_url": "https://example.com/tdd",
            "tags": ["测试", "工程"],
        },
        headers=_auth_headers(),
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["slug"] == "test-driven-dev"

    # Duplicate slug -> 409
    dup = client.post(
        "/api/skills",
        json={"slug": "test-driven-dev", "name": "Dup"},
        headers=_auth_headers(),
    )
    assert dup.status_code == 409

    # Filter by status & tag & search
    listed = client.get("/api/skills", params={"status": "learning", "tag": "测试", "q": "TDD"}).json()
    assert len(listed) == 1 and listed[0]["slug"] == "test-driven-dev"

    # Update
    upd = client.put(
        "/api/skills/test-driven-dev",
        json={"status": "favorite", "summary": "已纳入高频工作流"},
        headers=_auth_headers(),
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "favorite"

    # Delete
    dele = client.delete("/api/skills/test-driven-dev", headers=_auth_headers())
    assert dele.status_code == 200
    assert client.get("/api/skills/test-driven-dev").status_code == 404


def test_terms_crud_and_demo_html(client: TestClient) -> None:
    demo = "<!DOCTYPE html><html><body><div>Hi</div></body></html>"
    create_res = client.post(
        "/api/terms",
        json={
            "slug": "context-window",
            "term": "上下文窗口",
            "en_term": "Context Window",
            "category": "LLM 基础",
            "plain_explanation": "AI 一次能同时记住的文字容量上限。",
            "deep_dive_md": "## 重点\n\n类似短期工作记忆。",
            "demo_html": demo,
            "tags": ["上下文"],
        },
        headers=_auth_headers(),
    )
    assert create_res.status_code == 201
    assert create_res.json()["demo_html"] == demo

    found = client.get("/api/terms", params={"q": "短期工作记忆"}).json()
    assert any(t["slug"] == "context-window" for t in found)

    upd = client.put(
        "/api/terms/context-window",
        json={"plain_explanation": "就像 AI 桌面同时摊开的纸张数量。"},
        headers=_auth_headers(),
    )
    assert upd.status_code == 200
    assert "桌面" in upd.json()["plain_explanation"]

    assert client.delete("/api/terms/context-window", headers=_auth_headers()).status_code == 200


def test_frontend_index_served(client: TestClient) -> None:
    res = client.get("/")
    assert res.status_code == 200
    assert "AI_with_me" in res.text
    assert client.get("/api/nonexistent").status_code == 404
