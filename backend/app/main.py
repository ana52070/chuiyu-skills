"""FastAPI entrypoint for AI_with_me personal knowledge base."""

from __future__ import annotations

import sqlite3
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .auth import require_admin
from .config import get_app_title, get_frontend_dir, should_seed_on_empty
from .db import dump_tags, get_conn, init_db, parse_tags, utc_now_iso
from .schemas import SkillCreate, SkillOut, SkillUpdate, StatsOut, TermCreate, TermOut, TermUpdate
from .seed import seed_if_empty


def _row_to_skill(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "slug": row["slug"],
        "name": row["name"],
        "category": row["category"],
        "status": row["status"],
        "summary": row["summary"],
        "description_md": row["description_md"],
        "source_url": row["source_url"],
        "install_hint": row["install_hint"],
        "tags": parse_tags(row["tags_json"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _row_to_term(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "slug": row["slug"],
        "term": row["term"],
        "en_term": row["en_term"],
        "category": row["category"],
        "plain_explanation": row["plain_explanation"],
        "deep_dive_md": row["deep_dive_md"],
        "demo_html": row["demo_html"],
        "tags": parse_tags(row["tags_json"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _lookup_clause(slug_or_id: str) -> tuple[str, Any]:
    if slug_or_id.isdigit():
        return "id = ?", int(slug_or_id)
    return "slug = ?", slug_or_id.strip().lower()


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    init_db()
    if should_seed_on_empty():
        seed_if_empty()
    yield


app = FastAPI(
    title=get_app_title(),
    description="AI_with_me — Personal AI Knowledge Base (Skills + Interactive Technical Glossary).",
    version="0.1.0",
    openapi_url="/api/openapi.json",
    docs_url=None,
    redoc_url=None,
    lifespan=lifespan,
)


@app.get("/docs", include_in_schema=False)
def custom_swagger_ui():
    return get_swagger_ui_html(
        openapi_url="./api/openapi.json",
        title=f"{get_app_title()} · API Docs",
    )


@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    response.headers.setdefault("X-Frame-Options", "DENY")
    return response


# ---------------------------------------------------------------------------
# System & Auth
# ---------------------------------------------------------------------------


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "app": get_app_title()}


@app.get("/api/auth/verify")
def verify_auth(_admin: str = Depends(require_admin)) -> dict[str, bool]:
    return {"ok": True}


@app.get("/api/stats", response_model=StatsOut)
def get_stats() -> dict[str, Any]:
    with get_conn() as conn:
        skills_total = conn.execute("SELECT COUNT(*) FROM skills").fetchone()[0]
        status_rows = conn.execute(
            "SELECT status, COUNT(*) AS cnt FROM skills GROUP BY status"
        ).fetchall()
        skill_cats = [
            r[0]
            for r in conn.execute(
                "SELECT DISTINCT category FROM skills ORDER BY category"
            ).fetchall()
        ]
        terms_total = conn.execute("SELECT COUNT(*) FROM terms").fetchone()[0]
        terms_with_demo = conn.execute(
            "SELECT COUNT(*) FROM terms WHERE TRIM(demo_html) != ''"
        ).fetchone()[0]
        term_cats = [
            r[0]
            for r in conn.execute(
                "SELECT DISTINCT category FROM terms ORDER BY category"
            ).fetchall()
        ]

    by_status = {"favorite": 0, "learning": 0, "planned": 0}
    for row in status_rows:
        by_status[row["status"]] = row["cnt"]

    return {
        "skills_total": skills_total,
        "skills_by_status": by_status,
        "skill_categories": skill_cats,
        "terms_total": terms_total,
        "terms_with_demo": terms_with_demo,
        "term_categories": term_cats,
    }


# ---------------------------------------------------------------------------
# Skills CRUD
# ---------------------------------------------------------------------------


@app.get("/api/skills", response_model=list[SkillOut])
def list_skills(
    q: str = Query(default="", max_length=120),
    status_filter: str = Query(default="", alias="status", max_length=32),
    category: str = Query(default="", max_length=60),
    tag: str = Query(default="", max_length=60),
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    if status_filter:
        clauses.append("status = ?")
        params.append(status_filter.strip())
    if category:
        clauses.append("category = ?")
        params.append(category.strip())
    if q.strip():
        like = f"%{q.strip()}%"
        clauses.append(
            "(slug LIKE ? OR name LIKE ? OR summary LIKE ? OR description_md LIKE ? OR tags_json LIKE ?)"
        )
        params.extend([like, like, like, like, like])

    sql = "SELECT * FROM skills"
    if clauses:
        sql += " WHERE " + " AND ".join(clauses)
    sql += " ORDER BY CASE status WHEN 'favorite' THEN 0 WHEN 'learning' THEN 1 ELSE 2 END, updated_at DESC, id DESC"

    with get_conn() as conn:
        rows = conn.execute(sql, params).fetchall()

    items = [_row_to_skill(r) for r in rows]
    if tag.strip():
        wanted = tag.strip().lower()
        items = [item for item in items if any(t.lower() == wanted for t in item["tags"])]
    return items


@app.get("/api/skills/{slug_or_id}", response_model=SkillOut)
def get_skill(slug_or_id: str) -> dict[str, Any]:
    where, val = _lookup_clause(slug_or_id)
    with get_conn() as conn:
        row = conn.execute(f"SELECT * FROM skills WHERE {where}", (val,)).fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill not found.")
    return _row_to_skill(row)


@app.post("/api/skills", response_model=SkillOut, status_code=status.HTTP_201_CREATED)
def create_skill(payload: SkillCreate, _admin: str = Depends(require_admin)) -> dict[str, Any]:
    now = utc_now_iso()
    try:
        with get_conn() as conn:
            cur = conn.execute(
                """
                INSERT INTO skills (
                    slug, name, category, status, summary, description_md,
                    source_url, install_hint, tags_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.slug,
                    payload.name,
                    payload.category,
                    payload.status,
                    payload.summary,
                    payload.description_md,
                    payload.source_url,
                    payload.install_hint,
                    dump_tags(payload.tags),
                    now,
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM skills WHERE id = ?", (cur.lastrowid,)).fetchone()
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Skill slug '{payload.slug}' already exists.",
        )
    return _row_to_skill(row)


@app.put("/api/skills/{slug_or_id}", response_model=SkillOut)
def update_skill(
    slug_or_id: str,
    payload: SkillUpdate,
    _admin: str = Depends(require_admin),
) -> dict[str, Any]:
    where, val = _lookup_clause(slug_or_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return get_skill(slug_or_id)

    field_map: dict[str, Any] = {}
    for key, value in updates.items():
        if key == "tags":
            field_map["tags_json"] = dump_tags(value or [])
        else:
            field_map[key] = value
    field_map["updated_at"] = utc_now_iso()

    set_sql = ", ".join(f"{col} = ?" for col in field_map.keys())
    params = list(field_map.values())

    try:
        with get_conn() as conn:
            existing = conn.execute(f"SELECT id FROM skills WHERE {where}", (val,)).fetchone()
            if existing is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill not found.")
            params.append(existing["id"])
            conn.execute(f"UPDATE skills SET {set_sql} WHERE id = ?", params)
            row = conn.execute("SELECT * FROM skills WHERE id = ?", (existing["id"],)).fetchone()
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Skill slug already exists.",
        )
    return _row_to_skill(row)


@app.delete("/api/skills/{slug_or_id}", status_code=status.HTTP_200_OK)
def delete_skill(slug_or_id: str, _admin: str = Depends(require_admin)) -> dict[str, Any]:
    where, val = _lookup_clause(slug_or_id)
    with get_conn() as conn:
        existing = conn.execute(f"SELECT id, slug FROM skills WHERE {where}", (val,)).fetchone()
        if existing is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill not found.")
        conn.execute("DELETE FROM skills WHERE id = ?", (existing["id"],))
    return {"deleted": True, "id": existing["id"], "slug": existing["slug"]}


# ---------------------------------------------------------------------------
# Terms (技术术语) CRUD
# ---------------------------------------------------------------------------


@app.get("/api/terms", response_model=list[TermOut])
def list_terms(
    q: str = Query(default="", max_length=120),
    category: str = Query(default="", max_length=60),
    tag: str = Query(default="", max_length=60),
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    if category:
        clauses.append("category = ?")
        params.append(category.strip())
    if q.strip():
        like = f"%{q.strip()}%"
        clauses.append(
            "(slug LIKE ? OR term LIKE ? OR en_term LIKE ? OR plain_explanation LIKE ? "
            "OR deep_dive_md LIKE ? OR tags_json LIKE ?)"
        )
        params.extend([like, like, like, like, like, like])

    sql = "SELECT * FROM terms"
    if clauses:
        sql += " WHERE " + " AND ".join(clauses)
    sql += " ORDER BY updated_at DESC, id DESC"

    with get_conn() as conn:
        rows = conn.execute(sql, params).fetchall()

    items = [_row_to_term(r) for r in rows]
    if tag.strip():
        wanted = tag.strip().lower()
        items = [item for item in items if any(t.lower() == wanted for t in item["tags"])]
    return items


@app.get("/api/terms/{slug_or_id}", response_model=TermOut)
def get_term(slug_or_id: str) -> dict[str, Any]:
    where, val = _lookup_clause(slug_or_id)
    with get_conn() as conn:
        row = conn.execute(f"SELECT * FROM terms WHERE {where}", (val,)).fetchone()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Term not found.")
    return _row_to_term(row)


@app.post("/api/terms", response_model=TermOut, status_code=status.HTTP_201_CREATED)
def create_term(payload: TermCreate, _admin: str = Depends(require_admin)) -> dict[str, Any]:
    now = utc_now_iso()
    try:
        with get_conn() as conn:
            cur = conn.execute(
                """
                INSERT INTO terms (
                    slug, term, en_term, category, plain_explanation, deep_dive_md,
                    demo_html, tags_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.slug,
                    payload.term,
                    payload.en_term,
                    payload.category,
                    payload.plain_explanation,
                    payload.deep_dive_md,
                    payload.demo_html,
                    dump_tags(payload.tags),
                    now,
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM terms WHERE id = ?", (cur.lastrowid,)).fetchone()
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Term slug '{payload.slug}' already exists.",
        )
    return _row_to_term(row)


@app.put("/api/terms/{slug_or_id}", response_model=TermOut)
def update_term(
    slug_or_id: str,
    payload: TermUpdate,
    _admin: str = Depends(require_admin),
) -> dict[str, Any]:
    where, val = _lookup_clause(slug_or_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return get_term(slug_or_id)

    field_map: dict[str, Any] = {}
    for key, value in updates.items():
        if key == "tags":
            field_map["tags_json"] = dump_tags(value or [])
        else:
            field_map[key] = value
    field_map["updated_at"] = utc_now_iso()

    set_sql = ", ".join(f"{col} = ?" for col in field_map.keys())
    params = list(field_map.values())

    try:
        with get_conn() as conn:
            existing = conn.execute(f"SELECT id FROM terms WHERE {where}", (val,)).fetchone()
            if existing is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Term not found.")
            params.append(existing["id"])
            conn.execute(f"UPDATE terms SET {set_sql} WHERE id = ?", params)
            row = conn.execute("SELECT * FROM terms WHERE id = ?", (existing["id"],)).fetchone()
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Term slug already exists.",
        )
    return _row_to_term(row)


@app.delete("/api/terms/{slug_or_id}", status_code=status.HTTP_200_OK)
def delete_term(slug_or_id: str, _admin: str = Depends(require_admin)) -> dict[str, Any]:
    where, val = _lookup_clause(slug_or_id)
    with get_conn() as conn:
        existing = conn.execute(f"SELECT id, slug FROM terms WHERE {where}", (val,)).fetchone()
        if existing is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Term not found.")
        conn.execute("DELETE FROM terms WHERE id = ?", (existing["id"],))
    return {"deleted": True, "id": existing["id"], "slug": existing["slug"]}


# ---------------------------------------------------------------------------
# Frontend Static Hosting (works at both / and subpath proxy like /ai/)
# ---------------------------------------------------------------------------

frontend_dir = get_frontend_dir()
if frontend_dir.is_dir():
    @app.get("/")
    def serve_index() -> FileResponse:
        return FileResponse(frontend_dir / "index.html")

    app.mount("/static", StaticFiles(directory=str(frontend_dir)), name="static")

    @app.get("/{full_path:path}")
    def serve_frontend_asset(full_path: str):
        if full_path.startswith("api/") or full_path == "api":
            return JSONResponse(status_code=404, content={"detail": "Not found."})
        candidate = (frontend_dir / full_path).resolve()
        try:
            candidate.relative_to(frontend_dir.resolve())
        except ValueError:
            return JSONResponse(status_code=404, content={"detail": "Not found."})
        if candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(frontend_dir / "index.html")
