#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASSWORD_FILE="$ROOT/.opencode-server-password"

if [ ! -r "$PASSWORD_FILE" ]; then
  echo "Password file tidak ditemukan: $PASSWORD_FILE" >&2
  exit 1
fi

OPENCODE_SERVER_PASSWORD="$(cat "$PASSWORD_FILE")"
export OPENCODE_SERVER_PASSWORD

exec /home/hostinesia/.opencode/bin/opencode serve --port 11437
