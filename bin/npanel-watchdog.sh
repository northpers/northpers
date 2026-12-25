#!/usr/bin/env bash
# Menjaga nPanel tetap hidup: restart aplikasi bila port/HTTP tidak merespons.
set -u
PATH=/usr/local/bin:/usr/bin:/bin
LOG=/home/hostinesia/northline/backend/logs/npanel-watchdog.log
mkdir -p "$(dirname "$LOG")" 2>/dev/null || true

check() {
  local app="$1" port="$2" state="/tmp/npanel-watchdog-$1"
  if ss -ltn 2>/dev/null | grep -q ":$port " \
    && curl -s -o /dev/null --max-time 10 "http://[::ffff:127.0.0.1]:$port/AppNorthAdmin"; then
    rm -f "$state"
    return 0
  fi
  if [ -f "$state" ] && [ $(( $(date +%s) - $(cat "$state" 2>/dev/null || echo 0) )) -lt 300 ]; then
    return 0
  fi
  date +%s > "$state"
  echo "$(date -Is) restart $app (port $port)" >> "$LOG"
  PORT="$port" NPANEL_HOST=0.0.0.0 pm2 restart "$app" --update-env >/dev/null 2>&1 || true
}

check northline 9001
check northline-2 9002
