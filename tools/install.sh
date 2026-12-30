#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
SKILLS_DIR="$REPO_ROOT/skills"

TARGET=""
PROFILE="all"
MODE="link"
DRY_RUN=0

usage() {
  cat <<'EOF'
Usage: install.sh --target <claude|codex|openclaw|PATH> [options]

Options:
  --target <value>     claude   -> ~/.claude/skills
                       codex    -> ~/.codex/skills
                       openclaw -> ${OPENCLAW_SKILLS:-~/.openclaw/workspace/skills}
                       <PATH>   -> custom destination directory
  --profile <value>    Filter by metadata.profile: all|core|work|infra|personal (default: all)
  --copy               Copy skill directories instead of creating symlinks
  --dry-run            Print planned actions without making any changes
  -h, --help           Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target)
      [[ $# -ge 2 ]] || { echo "ERROR: --target requires a value" >&2; exit 1; }
      TARGET="$2"
      shift 2
      ;;
    --target=*)
      TARGET="${1#*=}"
      shift
      ;;
    --profile)
      [[ $# -ge 2 ]] || { echo "ERROR: --profile requires a value" >&2; exit 1; }
      PROFILE="$2"
      shift 2
      ;;
    --profile=*)
      PROFILE="${1#*=}"
      shift
      ;;
    --copy)
      MODE="copy"
      shift
      ;;
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ -z "$TARGET" ]]; then
  echo "ERROR: --target is required" >&2
  usage >&2
  exit 1
fi

case "$PROFILE" in
  all|core|work|infra|personal) ;;
  *)
    echo "ERROR: invalid --profile '$PROFILE' (expected: all|core|work|infra|personal)" >&2
    exit 1
    ;;
esac

case "$TARGET" in
  claude)
    TARGET_DIR="$HOME/.claude/skills"
    ;;
  codex)
    TARGET_DIR="$HOME/.codex/skills"
    ;;
  openclaw)
    TARGET_DIR="${OPENCLAW_SKILLS:-$HOME/.openclaw/workspace/skills}"
    ;;
  *)
    TARGET_DIR="$TARGET"
    ;;
esac

find_python() {
  if command -v python3 >/dev/null 2>&1 && python3 -c "import sys" >/dev/null 2>&1; then
    echo "python3"
    return 0
  fi
  if command -v python >/dev/null 2>&1 && python -c "import sys" >/dev/null 2>&1; then
    echo "python"
    return 0
  fi
  return 1
}

PYTHON_BIN=""
if PYTHON_BIN="$(find_python)"; then
  :
else
  PYTHON_BIN=""
fi

read_profile() {
  local skill_md="$1"
  if [[ -n "$PYTHON_BIN" ]]; then
    "$PYTHON_BIN" - "$SCRIPT_DIR" "$skill_md" <<'PY'
import sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from _frontmatter import parse_skill_file
fm, _ = parse_skill_file(Path(sys.argv[2]))
meta = fm.get("metadata") if isinstance(fm.get("metadata"), dict) else {}
print(str(meta.get("profile", "")).strip())
PY
    return 0
  fi

  # Fallback parser for metadata.profile if Python is unavailable.
  awk '
    NR == 1 && $0 ~ /^---[[:space:]]*$/ { in_fm = 1; next }
    in_fm && $0 ~ /^---[[:space:]]*$/ { exit }
    in_fm && $0 ~ /^metadata:[[:space:]]*$/ { in_meta = 1; next }
    in_fm && in_meta && $0 ~ /^[^[:space:]#]/ { in_meta = 0 }
    in_fm && in_meta && $0 ~ /^[[:space:]]+profile:[[:space:]]*/ {
      val = $0
      sub(/^[[:space:]]+profile:[[:space:]]*/, "", val)
      sub(/[[:space:]]+#.*$/, "", val)
      gsub(/^["'\'']|["'\'']$/, "", val)
      gsub(/^[[:space:]]+|[[:space:]]+$/, "", val)
      print val
      exit
    }
  ' "$skill_md"
}

if [[ ! -d "$SKILLS_DIR" ]]; then
  echo "No skills directory found at $SKILLS_DIR."
  exit 0
fi

total_found=0
installed=0
skipped=0

echo "Target: $TARGET_DIR (mode: $MODE, profile: $PROFILE, dry-run: $DRY_RUN)"

for entry in "$SKILLS_DIR"/*; do
  [[ -d "$entry" ]] || continue
  name="$(basename "$entry")"
  [[ "$name" == .* ]] && continue
  skill_md="$entry/SKILL.md"
  [[ -f "$skill_md" ]] || continue

  skill_profile="$(read_profile "$skill_md")"
  if [[ "$PROFILE" != "all" && "$skill_profile" != "$PROFILE" ]]; then
    continue
  fi

  total_found=$((total_found + 1))
  dest="$TARGET_DIR/$name"

  if [[ -e "$dest" && ! -L "$dest" ]]; then
    echo "SKIP: $dest (already exists and is not a symlink)"
    skipped=$((skipped + 1))
    continue
  fi

  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "DRY-RUN [$MODE]: $entry -> $dest"
    installed=$((installed + 1))
    continue
  fi

  mkdir -p "$TARGET_DIR"
  if [[ "$MODE" == "link" ]]; then
    if [[ -L "$dest" ]]; then
      rm "$dest"
    fi
    ln -s "$entry" "$dest"
    echo "LINKED: $dest -> $entry"
  else
    if [[ -L "$dest" ]]; then
      rm "$dest"
    fi
    cp -R "$entry" "$dest"
    echo "COPIED: $entry -> $dest"
  fi
  installed=$((installed + 1))
done

if [[ "$total_found" -eq 0 ]]; then
  echo "No matching skills found (profile: $PROFILE)."
else
  echo "Done: $installed processed, $skipped skipped."
fi
