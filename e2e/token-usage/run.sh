#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
export EVIDENCE_DIR="${EVIDENCE_DIR:-${TMPDIR:-/tmp}/e2e-token-usage-$STAMP-$$}"

if [[ -e "$EVIDENCE_DIR" ]]; then
  if [[ ! -d "$EVIDENCE_DIR" ]] || [[ -n "$(find "$EVIDENCE_DIR" -mindepth 1 -print -quit)" ]]; then
    printf 'Evidence directory must be new or empty: %s\n' "$EVIDENCE_DIR" >&2
    exit 2
  fi
else
  mkdir -m 700 "$EVIDENCE_DIR"
fi
mkdir -p "$EVIDENCE_DIR/logs" "$EVIDENCE_DIR/screenshots"
chmod 700 "$EVIDENCE_DIR" "$EVIDENCE_DIR/logs" "$EVIDENCE_DIR/screenshots"
CA_BUNDLE="${E2E_CA_BUNDLE:-/root/.ccr/ca-bundle.crt}"
if [[ -r "$CA_BUNDLE" ]]; then
  export NODE_EXTRA_CA_CERTS="$CA_BUNDLE"
fi

exec node "$SCRIPT_DIR/run.mjs" "$@"
