"""Dependency-free parser for YAML frontmatter in SKILL.md files."""

from __future__ import annotations

from pathlib import Path
from typing import Any


class FrontmatterError(ValueError):
    """Raised when a SKILL.md file has missing or malformed frontmatter."""


def _strip_inline_comment(value: str) -> str:
    """Strip an unquoted trailing '# comment' preceded by whitespace."""
    in_single = False
    in_double = False
    escaped = False

    for idx, ch in enumerate(value):
        if escaped:
            escaped = False
            continue
        if in_double:
            if ch == "\\":
                escaped = True
            elif ch == '"':
                in_double = False
            continue
        if in_single:
            if ch == "'":
                in_single = False
            continue
        if ch == '"':
            in_double = True
        elif ch == "'":
            in_single = True
        elif ch == "#" and idx > 0 and value[idx - 1].isspace():
            return value[:idx].rstrip()
    return value.rstrip()


def _unquote_scalar(raw: str) -> str:
    """Unquote a single- or double-quoted YAML scalar, or return raw trimmed."""
    text = _strip_inline_comment(raw.strip())
    if len(text) >= 2 and text[0] == '"' and text[-1] == '"':
        inner = text[1:-1]
        out: list[str] = []
        i = 0
        escapes = {
            "n": "\n",
            "r": "\r",
            "t": "\t",
            '"': '"',
            "\\": "\\",
        }
        while i < len(inner):
            ch = inner[i]
            if ch == "\\" and i + 1 < len(inner):
                nxt = inner[i + 1]
                out.append(escapes.get(nxt, nxt))
                i += 2
            else:
                out.append(ch)
                i += 1
        return "".join(out)
    if len(text) >= 2 and text[0] == "'" and text[-1] == "'":
        return text[1:-1].replace("''", "'")
    return text


def _collect_block_scalar(lines: list[str], start: int, parent_indent: int, folded: bool) -> tuple[str, int]:
    """Collect a YAML literal (|) or folded (>) block scalar."""
    collected: list[str] = []
    block_indent: int | None = None
    i = start

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        if not stripped:
            collected.append("")
            i += 1
            continue
        indent = len(line) - len(line.lstrip(" "))
        if indent <= parent_indent:
            break
        if block_indent is None:
            block_indent = indent
        collected.append(line[block_indent:] if len(line) >= block_indent else stripped)
        i += 1

    while collected and collected[-1] == "":
        collected.pop()

    if not folded:
        return "\n".join(collected), i

    # Fold single newlines into spaces; preserve paragraph breaks (empty lines).
    paragraphs: list[str] = []
    buf: list[str] = []
    for item in collected:
        if item == "":
            if buf:
                paragraphs.append(" ".join(buf))
                buf = []
            paragraphs.append("")
        else:
            buf.append(item.strip())
    if buf:
        paragraphs.append(" ".join(buf))
    return "\n".join(paragraphs), i


def _parse_block(lines: list[str], start: int, base_indent: int) -> tuple[Any, int]:
    """Parse an indented YAML mapping or sequence block starting at start."""
    # Peek first meaningful line to decide between list and mapping.
    i = start
    while i < len(lines):
        s = lines[i].strip()
        if not s or s.startswith("#"):
            i += 1
            continue
        break
    else:
        return {}, i

    first_indent = len(lines[i]) - len(lines[i].lstrip(" "))
    if first_indent < base_indent:
        return {}, i

    if lines[i].lstrip(" ").startswith("- ") or lines[i].strip() == "-":
        items: list[Any] = []
        while i < len(lines):
            line = lines[i]
            s = line.strip()
            if not s or s.startswith("#"):
                i += 1
                continue
            indent = len(line) - len(line.lstrip(" "))
            if indent < first_indent:
                break
            if indent > first_indent:
                raise FrontmatterError(f"Unexpected indentation in list at frontmatter line {i + 1}")
            if not (s.startswith("- ") or s == "-"):
                break
            val = s[2:].strip() if s.startswith("- ") else ""
            items.append(_unquote_scalar(val))
            i += 1
        return items, i

    mapping: dict[str, Any] = {}
    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s or s.startswith("#"):
            i += 1
            continue
        if "\t" in line[: len(line) - len(line.lstrip(" \t"))]:
            raise FrontmatterError(f"Tab indentation is not supported in frontmatter line {i + 1}")
        indent = len(line) - len(line.lstrip(" "))
        if indent < first_indent:
            break
        if indent > first_indent:
            raise FrontmatterError(f"Unexpected indentation at frontmatter line {i + 1}: {line!r}")

        if ":" not in s:
            raise FrontmatterError(f"Expected 'key: value' at frontmatter line {i + 1}: {line!r}")

        key, raw_val = s.split(":", 1)
        key = key.strip()
        if not key:
            raise FrontmatterError(f"Empty key at frontmatter line {i + 1}")

        val_str = raw_val.strip()
        val_no_comment = _strip_inline_comment(val_str)

        if val_no_comment in {">", ">-", ">+", "|", "|-", "|+"}:
            folded = val_no_comment.startswith(">")
            block_val, i = _collect_block_scalar(lines, i + 1, indent, folded=folded)
            mapping[key] = block_val
            continue

        if val_no_comment == "":
            # Nested mapping/list or empty scalar.
            j = i + 1
            while j < len(lines):
                ns = lines[j].strip()
                if not ns or ns.startswith("#"):
                    j += 1
                    continue
                next_indent = len(lines[j]) - len(lines[j].lstrip(" "))
                if next_indent > indent:
                    nested, i = _parse_block(lines, j, next_indent)
                    mapping[key] = nested
                else:
                    mapping[key] = ""
                    i = j
                break
            else:
                mapping[key] = ""
                i = j
            continue

        mapping[key] = _unquote_scalar(val_str)
        i += 1

    return mapping, i


def split_frontmatter(text: str) -> tuple[dict[str, Any], str]:
    """Split markdown text into (frontmatter_dict, body_text)."""
    normalized = text.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    lines = normalized.split("\n")

    if not lines or lines[0].strip() != "---":
        raise FrontmatterError("Missing opening '---' frontmatter delimiter on line 1")

    end_idx: int | None = None
    for idx in range(1, len(lines)):
        if lines[idx].strip() in {"---", "..."}:
            end_idx = idx
            break

    if end_idx is None:
        raise FrontmatterError("Missing closing '---' frontmatter delimiter")

    fm_lines = lines[1:end_idx]
    body = "\n".join(lines[end_idx + 1 :])

    data, _ = _parse_block(fm_lines, 0, 0)
    if not isinstance(data, dict):
        raise FrontmatterError("Frontmatter root must be a key-value mapping")

    return data, body


def parse_skill_file(path: Path) -> tuple[dict[str, Any], str]:
    """Read and parse a SKILL.md file from disk."""
    content = path.read_text(encoding="utf-8")
    return split_frontmatter(content)
