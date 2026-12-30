#!/usr/bin/env python3
"""Validate all skills in skills/ using only the Python standard library."""

from __future__ import annotations

import re
import sys
from pathlib import Path
from urllib.parse import unquote

TOOLS_DIR = Path(__file__).resolve().parent
REPO_ROOT = TOOLS_DIR.parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from _frontmatter import FrontmatterError, parse_skill_file  # noqa: E402

KEBAB_CASE_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$")

VALID_PROFILES = {"core", "work", "infra", "personal"}
VALID_STATUSES = {"draft", "active", "deprecated"}
REQUIRED_METADATA_KEYS = ("title", "category", "profile", "status", "version")

MIN_DESC_LEN = 40
MAX_DESC_LEN = 1024
MAX_BODY_LINES = 500

SECRET_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("OpenAI-style sk- secret", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}")),
    ("AWS access key (AKIA...)", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("Private key header", re.compile(r"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----")),
]

ASSIGNMENT_SECRET_RE = re.compile(
    r"(?i)\b(password|passwd|api[_-]?token|access[_-]?token|auth[_-]?token|secret[_-]?token|token)"
    r"\s*([:=])\s*"
    r"(?:'([^'\n]+)'|\"([^\"\n]+)\"|([^\s#;,)]+))"
)

PLACEHOLDER_HINTS = (
    "<",
    ">",
    "${",
    "$",
    "os.environ",
    "os.getenv",
    "process.env",
    "env.",
    "env[",
    "your_",
    "your-",
    "example",
    "placeholder",
    "replace",
    "changeme",
    "change_me",
    "dummy",
    "todo",
    "xxx",
    "***",
    "...",
    "redacted",
)

IGNORED_LINK_SCHEMES = ("http://", "https://", "mailto:", "tel:", "data:", "file://")
MARKDOWN_LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
FENCE_RE = re.compile(r"^\s*(`{3,}|~{3,})")


def _configure_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _is_placeholder_value(val: str) -> bool:
    low = val.strip().lower()
    if not low or low in {"none", "null", "nil", "true", "false", "empty"}:
        return True
    if any(hint in low for hint in PLACEHOLDER_HINTS):
        return True
    if set(low) <= {"*", "x", ".", "-", "_"}:
        return True
    # Pure uppercase snake env var name like MY_API_TOKEN without digits/mixed secret entropy.
    if re.fullmatch(r"[A-Z][A-Z0-9_]*", val.strip()) and "_" in val:
        return True
    return False


def _scan_secrets_in_text(text: str, rel_label: str) -> list[str]:
    errors: list[str] = []
    for line_no, line in enumerate(text.splitlines(), start=1):
        for desc, pattern in SECRET_PATTERNS:
            if pattern.search(line):
                errors.append(f"{rel_label}:{line_no}: possible secret detected ({desc})")

        for match in ASSIGNMENT_SECRET_RE.finditer(line):
            key = match.group(1)
            raw_val = match.group(3) or match.group(4) or match.group(5) or ""
            cleaned = raw_val.strip()
            # Skip short prose like "token: string" or "password: required" unless quoted.
            is_quoted = match.group(3) is not None or match.group(4) is not None
            if _is_placeholder_value(cleaned):
                continue
            if not is_quoted and len(cleaned) < 8:
                continue
            if not is_quoted and cleaned.lower() in {
                "string",
                "str",
                "required",
                "optional",
                "env",
                "environment",
                "secret",
                "hidden",
                "masked",
                "token",
                "password",
            }:
                continue
            # Also skip pure key-name documentation like "token: MY_TOKEN" already caught above,
            # or JSON/YAML prose with Chinese characters right after the key.
            if not is_quoted and re.search(r"[\u4e00-\u9fff]", cleaned):
                continue
            errors.append(
                f"{rel_label}:{line_no}: possible secret assignment detected ({key} = <redacted>)"
            )
    return errors


def _scan_skill_secrets(skill_dir: Path) -> list[str]:
    errors: list[str] = []
    for file_path in sorted(skill_dir.rglob("*")):
        if not file_path.is_file():
            continue
        if file_path.name == ".DS_Store" or "__pycache__" in file_path.parts:
            continue
        if file_path.suffix.lower() in {".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf", ".zip", ".gz", ".pyc"}:
            continue
        try:
            content = file_path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        rel_label = file_path.relative_to(REPO_ROOT).as_posix()
        errors.extend(_scan_secrets_in_text(content, rel_label))
    return errors


def _strip_inline_code(line: str) -> str:
    return re.sub(r"`+[^`]*`+", "", line)


def _check_relative_links(skill_md: Path, body: str) -> list[str]:
    warnings: list[str] = []
    rel_skill = skill_md.relative_to(REPO_ROOT).as_posix()
    in_fence = False
    fence_char = ""
    fence_len = 0

    for offset, line in enumerate(body.splitlines(), start=1):
        fence_match = FENCE_RE.match(line)
        if fence_match:
            marker = fence_match.group(1)
            if not in_fence:
                in_fence = True
                fence_char = marker[0]
                fence_len = len(marker)
            elif marker[0] == fence_char and len(marker) >= fence_len and line.strip() == marker:
                in_fence = False
            continue
        if in_fence:
            continue

        cleaned = _strip_inline_code(line)
        for match in MARKDOWN_LINK_RE.finditer(cleaned):
            raw_target = match.group(1).strip()
            # Handle optional markdown link titles: (path "title")
            if raw_target.startswith("<") and ">" in raw_target:
                target = raw_target[1 : raw_target.index(">")].strip()
            else:
                target = raw_target.split()[0] if raw_target else ""

            if not target or target.startswith("#"):
                continue
            if target.lower().startswith(IGNORED_LINK_SCHEMES):
                continue
            if target.startswith("/") or ("<" in target and ">" in target):
                continue

            path_part = target.split("#", 1)[0].split("?", 1)[0]
            if not path_part:
                continue
            path_part = unquote(path_part)
            resolved = (skill_md.parent / path_part).resolve()
            if not resolved.exists():
                warnings.append(f"{rel_skill} (body line {offset}): broken relative link '{target}'")
    return warnings


def validate_skill(skill_dir: Path) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    dir_name = skill_dir.name
    rel_dir = skill_dir.relative_to(REPO_ROOT).as_posix()

    if not KEBAB_CASE_RE.fullmatch(dir_name):
        errors.append(f"{rel_dir}: directory name '{dir_name}' is not valid kebab-case")

    skill_md = skill_dir / "SKILL.md"
    if not skill_md.is_file():
        errors.append(f"{rel_dir}: missing required SKILL.md")
        errors.extend(_scan_skill_secrets(skill_dir))
        return errors, warnings

    rel_skill = skill_md.relative_to(REPO_ROOT).as_posix()
    try:
        fm, body = parse_skill_file(skill_md)
    except FrontmatterError as exc:
        errors.append(f"{rel_skill}: {exc}")
        errors.extend(_scan_skill_secrets(skill_dir))
        return errors, warnings

    # name
    fm_name = fm.get("name")
    if not isinstance(fm_name, str) or not fm_name.strip():
        errors.append(f"{rel_skill}: missing required frontmatter field 'name'")
    elif fm_name.strip() != dir_name:
        errors.append(
            f"{rel_skill}: frontmatter 'name' ({fm_name!r}) does not match directory name ({dir_name!r})"
        )

    # description
    description = fm.get("description")
    if not isinstance(description, str) or not description.strip():
        errors.append(f"{rel_skill}: missing required frontmatter field 'description'")
    else:
        desc_len = len(description.strip())
        if desc_len < MIN_DESC_LEN or desc_len > MAX_DESC_LEN:
            errors.append(
                f"{rel_skill}: 'description' length must be {MIN_DESC_LEN}-{MAX_DESC_LEN} chars (got {desc_len})"
            )

    # metadata
    metadata = fm.get("metadata")
    if not isinstance(metadata, dict):
        errors.append(f"{rel_skill}: missing required frontmatter mapping 'metadata'")
    else:
        for key in REQUIRED_METADATA_KEYS:
            val = metadata.get(key)
            if not isinstance(val, str) or not val.strip():
                errors.append(f"{rel_skill}: missing required metadata field 'metadata.{key}'")

        profile = metadata.get("profile")
        if isinstance(profile, str) and profile.strip() and profile.strip() not in VALID_PROFILES:
            errors.append(
                f"{rel_skill}: invalid metadata.profile {profile!r} (expected one of: {', '.join(sorted(VALID_PROFILES))})"
            )

        status = metadata.get("status")
        if isinstance(status, str) and status.strip() and status.strip() not in VALID_STATUSES:
            errors.append(
                f"{rel_skill}: invalid metadata.status {status!r} (expected one of: {', '.join(sorted(VALID_STATUSES))})"
            )

        version = metadata.get("version")
        if isinstance(version, str) and version.strip() and not SEMVER_RE.fullmatch(version.strip()):
            errors.append(
                f"{rel_skill}: invalid metadata.version {version!r} (expected semver, e.g. 0.1.0)"
            )

    # Body length warning
    body_lines = body.splitlines()
    if len(body_lines) > MAX_BODY_LINES:
        warnings.append(
            f"{rel_skill}: body has {len(body_lines)} lines (recommended <= {MAX_BODY_LINES}; split details into references/)"
        )

    # Secret scan across all text files in the skill directory
    errors.extend(_scan_skill_secrets(skill_dir))

    # Relative link check in SKILL.md body
    warnings.extend(_check_relative_links(skill_md, body))

    return errors, warnings


def iter_skill_dirs(skills_root: Path) -> list[Path]:
    if not skills_root.is_dir():
        return []
    return sorted(
        p for p in skills_root.iterdir() if p.is_dir() and not p.name.startswith(".")
    )


def main() -> int:
    _configure_stdio()
    skills_root = REPO_ROOT / "skills"
    skill_dirs = iter_skill_dirs(skills_root)

    all_errors: list[str] = []
    all_warnings: list[str] = []

    for skill_dir in skill_dirs:
        errs, warns = validate_skill(skill_dir)
        all_errors.extend(errs)
        all_warnings.extend(warns)

    for warn in all_warnings:
        print(f"WARNING: {warn}")
    for err in all_errors:
        print(f"ERROR: {err}", file=sys.stderr)

    print(
        f"Checked {len(skill_dirs)} skill(s): "
        f"{len(all_errors)} error(s), {len(all_warnings)} warning(s)."
    )
    return 1 if all_errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
