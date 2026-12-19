#!/usr/bin/env bash
# Install the proto skills into Claude Code.
#
#   From a checkout:        ./install.sh                # copies skills/* -> ~/.claude/skills/
#   One-liner (no clone):   curl -fsSL https://raw.githubusercontent.com/OWNER/proto-skills/main/install.sh | bash
#   Project scope:          ./install.sh --project      # -> ./.claude/skills/ (commit it so cloud sessions see it)
#   Pin a ref:              PROTO_SKILLS_REF=v0.1.0 ./install.sh
#   Remove:                 ./install.sh --uninstall
#
# Replace OWNER below (or export PROTO_SKILLS_REPO=owner/repo) before publishing.
set -euo pipefail

REPO="${PROTO_SKILLS_REPO:-OWNER/proto-skills}"
REF="${PROTO_SKILLS_REF:-main}"
SKILLS=(proto proto-deploy proto-adr)

scope="user"; uninstall=0
for arg in "$@"; do
  case "$arg" in
    --project) scope="project" ;;
    --uninstall) uninstall=1 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

if [[ "$scope" == "project" ]]; then dest="$(pwd)/.claude/skills"; else dest="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"; fi

if [[ "$uninstall" == 1 ]]; then
  for s in "${SKILLS[@]}"; do rm -rf "$dest/$s" && echo "removed $dest/$s"; done
  exit 0
fi

# Source: the checkout we are running from, or a fresh tarball of the repo.
src=""
if [[ -n "${BASH_SOURCE[0]:-}" && -d "$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)/skills/proto" ]]; then
  src="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/skills"
else
  [[ "$REPO" == OWNER/* ]] && { echo "install.sh: set PROTO_SKILLS_REPO=owner/repo (the script's default OWNER was not replaced)" >&2; exit 1; }
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  echo "downloading $REPO@$REF ..."
  curl -fsSL "https://codeload.github.com/$REPO/tar.gz/$REF" | tar -xz -C "$tmp"
  src="$(find "$tmp" -maxdepth 2 -type d -name skills | head -1)"
fi

mkdir -p "$dest"
for s in "${SKILLS[@]}"; do
  rm -rf "$dest/$s"
  cp -R "$src/$s" "$dest/$s"
  rm -rf "$dest/$s/evals"            # test cases are for developing the skill, not using it
  echo "installed $dest/$s"
done

cat <<MSG

Done. In Claude Code, type /proto to scaffold, /proto-deploy to add infra, /proto-adr to record a decision.
Scope: $scope ($dest). Cloud sessions read project-scope skills from the repo, not ~/.claude; use --project there.
MSG
