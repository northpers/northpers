#!/usr/bin/env bash
#
# nPanel (np-screen) universal one-line installer.
#
#   curl -fsSL https://get.npanel.io/install.sh | sudo bash
#
# Flags: --port, --panel-path, --skip-nginx, --channel, --dir, --yes,
#        --db-host/--db-port/--db-user/--db-password/--db-name/--db-socket,
#        --admin-user, --skip-runtime, --skip-db, --skip-deps, --no-service,
#        --source <dir|tarball>

set -Eeuo pipefail

APP_NAME="nPanel"
# Deliberately ignore ambient environment values here: a panel install must be
# reproducible even when the invoking shell already exported another app's
# DB_* / PORT variables. Only flags or an existing target .env supply values.
INSTALL_DIR="/usr/local/npanel"
PANEL_PORT=8888
PANEL_PATH=""
PANEL_CHANNEL="stable"
ASSUME_YES=0
SKIP_NGINX=0
SKIP_RUNTIME=0
SKIP_APP_DEPS=0
SKIP_DB=0
SKIP_DEPS=0
NO_SERVICE=0
ADMIN_USER="admin"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd || pwd)"
PORT_SET=0
PATH_SET=0
DB_HOST_SET=0
DB_USER="root"
DB_PASSWORD=""
DB_HOST="127.0.0.1"
DB_PORT="3306"
DB_NAME="npanel"
DB_SOCKET=""

RED='\033[31m'; GREEN='\033[32m'; YELLOW='\033[33m'; BOLD='\033[1m'; DIM='\033[2m'; RESET='\033[0m'

log()  { printf '%s\n' "$*"; }
step() { printf "${RED}${BOLD}==>${RESET} ${BOLD}%s${RESET}\n" "$*"; }
ok()   { printf "${GREEN}  ok${RESET}  %s\n" "$*"; }
warn() { printf "${YELLOW}warn${RESET}  %s\n" "$*"; }
die()  { printf "${RED}error${RESET} %s\n" "$*" >&2; exit 1; }

usage() {
  cat <<'EOF'
nPanel universal installer

Usage: install.sh [options]

  --port <port>          Panel port (default 8888; random 10000-60000 if busy)
  --panel-path <path>    Secret entrance path (default: random 8 characters)
  --skip-nginx           Do not install or start Nginx
  --channel stable|beta  Release channel (default stable)
  --dir <path>           Install directory (default /usr/local/npanel)
  --source <dir|tar.gz>   Application source (default: this script's directory)
  --admin-user <name>    Initial admin username (default admin)
  --db-host <host>       MySQL/MariaDB host (default 127.0.0.1)
  --db-port <port>       MySQL/MariaDB port (default 3306)
  --db-socket <path>     MySQL/MariaDB unix socket
  --db-user <user>       MySQL/MariaDB user (default root)
  --db-password <pass>   MySQL/MariaDB password
  --db-name <name>       Panel database (default npanel)
  --skip-runtime         Use the system Node.js instead of an isolated runtime
  --skip-app-deps        Do not run npm install for backend dependencies
  --skip-db              Do not prepare a database (configure later)
  --skip-deps            Do not install system packages
  --no-service           Do not register the systemd service
  --yes                  Assume yes for prompts
  -h, --help             Show this help
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port) PANEL_PORT="${2:?}"; PORT_SET=1; shift 2 ;;
    --panel-path) PANEL_PATH="${2:-}"; PATH_SET=1; shift 2 ;;
    --skip-nginx) SKIP_NGINX=1; shift ;;
    --channel) PANEL_CHANNEL="${2:-stable}"; shift 2 ;;
    --dir|--prefix) INSTALL_DIR="${2:?}"; shift 2 ;;
    --source) SRC_DIR="${2:?}"; shift 2 ;;
    --admin-user) ADMIN_USER="${2:?}"; shift 2 ;;
    --db-host) DB_HOST="${2:?}"; DB_HOST_SET=1; DB_SOCKET=""; shift 2 ;;
    --db-port) DB_PORT="${2:?}"; shift 2 ;;
    --db-socket) DB_SOCKET="${2:?}"; shift 2 ;;
    --db-user) DB_USER="${2:?}"; shift 2 ;;
    --db-password) DB_PASSWORD="${2:-}"; shift 2 ;;
    --db-name) DB_NAME="${2:?}"; shift 2 ;;
    --skip-runtime) SKIP_RUNTIME=1; shift ;;
    --skip-app-deps) SKIP_APP_DEPS=1; shift ;;
    --skip-db) SKIP_DB=1; shift ;;
    --skip-deps) SKIP_DEPS=1; shift ;;
    --no-service) NO_SERVICE=1; shift ;;
    --yes|-y) ASSUME_YES=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown option: $1 (try --help)" ;;
  esac
done

IS_ROOT=0
[[ "${EUID}" -eq 0 ]] && IS_ROOT=1
if [[ "$IS_ROOT" -ne 1 && "$INSTALL_DIR" == /usr/local/* ]]; then
  die "Run as root (sudo bash install.sh) or pass --dir to a writable location."
fi

# ---------------------------------------------------------------------------
# Preflight
# ---------------------------------------------------------------------------
OS_ID="unknown"; OS_LIKE=""; OS_PRETTY="Linux"; WSL=0
if [[ -r /etc/os-release ]]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  OS_ID="${ID:-unknown}"; OS_LIKE="${ID_LIKE:-}"; OS_PRETTY="${PRETTY_NAME:-Linux}"
fi
grep -qi microsoft /proc/version 2>/dev/null && WSL=1
ARCH="$(uname -m)"
case "$ARCH" in
  x86_64|amd64) NODE_ARCH="x64" ;;
  aarch64|arm64) NODE_ARCH="arm64" ;;
  *) die "Unsupported CPU architecture: $ARCH" ;;
esac

MEM_MB="$(awk '/MemTotal/ { printf "%d", $2 / 1024 }' /proc/meminfo 2>/dev/null || echo 0)"
DISK_MB="$(df -Pm "$(dirname "$INSTALL_DIR")" 2>/dev/null | awk 'NR == 2 { print $4 }' || echo 0)"
[[ "$DISK_MB" =~ ^[0-9]+$ ]] || DISK_MB=0
(( MEM_MB >= 512 )) || warn "RAM detected: ${MEM_MB} MB (the PRD recommends at least 512 MB)."
(( DISK_MB == 0 || DISK_MB >= 2048 )) || die "Not enough free disk space in $(dirname "$INSTALL_DIR") (${DISK_MB} MB; need 2 GB)."

port_busy() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -tlnH 2>/dev/null | awk '{ print $4 }' | grep -Eq "[:.]${port}$"
  else
    (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null && return 0 || return 1
  fi
}

if [[ "$PANEL_PORT" =~ ^[0-9]+$ ]] && (( PANEL_PORT >= 1 && PANEL_PORT <= 65535 )); then
  if port_busy "$PANEL_PORT"; then
    if (( PORT_SET )); then
      die "Port $PANEL_PORT is already in use. Choose another with --port."
    fi
    PANEL_PORT="$(( (RANDOM % 50000) + 10000 ))"
    while port_busy "$PANEL_PORT"; do PANEL_PORT="$(( (RANDOM % 50000) + 10000 ))"; done
    warn "Default port is busy; selected safe port $PANEL_PORT."
  fi
else
  die "Invalid port: $PANEL_PORT"
fi

if (( ! PATH_SET )); then
  random_token="$(head -c 64 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')"
  PANEL_PATH="${random_token:0:8}"
fi
if [[ -n "$PANEL_PATH" && ! "$PANEL_PATH" =~ ^[A-Za-z0-9_-]{4,64}$ ]]; then
  die "Security entrance path must be 4-64 characters (letters, numbers, - _)."
fi

step "Preflight"
ok "$OS_PRETTY ($ARCH)$([[ $WSL -eq 1 ]] && echo ' · WSL2')"
ok "RAM ${MEM_MB} MB · free disk ${DISK_MB} MB · panel port ${PANEL_PORT}"

# ---------------------------------------------------------------------------
# Source resolution
# ---------------------------------------------------------------------------
step "Source"
TMP_SRC=""
cleanup() { if [[ -n "$TMP_SRC" ]]; then rm -rf "$TMP_SRC"; fi; return 0; }
trap cleanup EXIT
if [[ -f "$SRC_DIR/install.sh" && -f "$SRC_DIR/backend/server.js" ]]; then
  ok "Using local source tree: $SRC_DIR"
elif [[ -f "$SRC_DIR" ]]; then
  TMP_SRC="$(mktemp -d)"
  tar -C "$TMP_SRC" -xf "$SRC_DIR"
  SRC_DIR="$(find "$TMP_SRC" -maxdepth 1 -mindepth 1 -type d | head -n 1)"
  ok "Using source archive: $SRC_DIR"
elif [[ "$SRC_DIR" =~ ^https?:// ]]; then
  TMP_SRC="$(mktemp -d)"
  curl -fsSL "$SRC_DIR" | tar -C "$TMP_SRC" -xz
  SRC_DIR="$(find "$TMP_SRC" -maxdepth 1 -mindepth 1 -type d | head -n 1)"
  ok "Downloaded source: $SRC_DIR"
else
  die "No application source found. Run this script from the nPanel repository or pass --source <dir|tar.gz|url>."
fi
[[ -f "$SRC_DIR/backend/server.js" ]] || die "Invalid source: backend/server.js not found in $SRC_DIR"

# ---------------------------------------------------------------------------
# Dependencies
# ---------------------------------------------------------------------------
PKG_MANAGER=""
for candidate in apt-get dnf yum pacman zypper apk; do
  command -v "$candidate" >/dev/null 2>&1 && { PKG_MANAGER="$candidate"; break; }
done

pkg_install() {
  [[ -n "$PKG_MANAGER" ]] || { warn "No supported package manager; install manually: $*"; return 1; }
  if (( ! ASSUME_YES )); then
    read -r -p "Install system packages ($*) with $PKG_MANAGER? [Y/n] " answer || true
    [[ "${answer:-y}" =~ ^[Nn]$ ]] && return 1
  fi
  case "$PKG_MANAGER" in
    apt-get) DEBIAN_FRONTEND=noninteractive apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq "$@" ;;
    dnf) dnf install -y -q "$@" ;;
    yum) yum install -y -q "$@" ;;
    pacman) pacman -Sy --noconfirm --needed "$@" ;;
    zypper) zypper --non-interactive install "$@" ;;
    apk) apk add --no-cache "$@" ;;
  esac
}

step "System dependencies"
if (( SKIP_DEPS )); then
  warn "Skipped (--skip-deps)."
else
  MISSING=()
  for cmd in curl git tar openssl xz jq; do command -v "$cmd" >/dev/null 2>&1 || MISSING+=("$cmd"); done
  command -v make >/dev/null 2>&1 || MISSING+=(build-tools)
  if (( ${#MISSING[@]} )); then
    case "$PKG_MANAGER" in
      apt-get) pkg_install curl git tar openssl xz-utils jq build-essential ca-certificates || true ;;
      dnf|yum) pkg_install curl git tar openssl xz jq gcc gcc-c++ make || true ;;
      pacman) pkg_install curl git tar openssl xz jq base-devel || true ;;
      zypper) pkg_install curl git tar openssl xz jq gcc gcc-c++ make || true ;;
      apk) pkg_install curl git tar openssl xz jq build-base || true ;;
      *) warn "Install these manually: ${MISSING[*]}" ;;
    esac
  fi
  ok "Core tools available."

  if (( ! SKIP_NGINX )); then
    if command -v nginx >/dev/null 2>&1; then
      ok "Nginx detected: $(command -v nginx)"
    else
      pkg_install nginx || warn "Nginx not installed; nPanel will still run."
    fi
    if command -v systemctl >/dev/null 2>&1 && systemctl list-unit-files nginx.service >/dev/null 2>&1; then
      systemctl enable --now nginx >/dev/null 2>&1 || warn "Could not start Nginx automatically."
    fi
  else
    warn "Nginx skipped (--skip-nginx)."
  fi
fi

# ---------------------------------------------------------------------------
# Directory layout (PRD section 5)
# ---------------------------------------------------------------------------
step "Directory layout"
mkdir -p "$INSTALL_DIR"/{bin,core,public,runtime,data,backups,logs}
chmod 700 "$INSTALL_DIR/data"
CORE_DIR="$INSTALL_DIR/core"
ENV_FILE="$CORE_DIR/.env"
LOG_DIR="$INSTALL_DIR/logs"
ok "$INSTALL_DIR/{bin,core,public,runtime,data,backups,logs}"

# ---------------------------------------------------------------------------
# Isolated Node runtime
# ---------------------------------------------------------------------------
step "Node.js runtime"
SYSTEM_NODE="$(command -v node || true)"
RUNTIME_NODE="$INSTALL_DIR/runtime/node/bin/node"
if (( SKIP_RUNTIME )); then
  [[ -n "$SYSTEM_NODE" ]] || die "No system Node.js found and --skip-runtime was passed."
  RUNTIME_NODE="$SYSTEM_NODE"
  ok "Using system Node.js: $($SYSTEM_NODE --version)"
elif [[ -x "$RUNTIME_NODE" ]]; then
  ok "Existing isolated runtime: $($RUNTIME_NODE --version)"
else
  NODE_INSTALLED=0
  if command -v curl >/dev/null 2>&1; then
    NODE_INDEX="$(curl -fsSL --max-time 30 https://nodejs.org/dist/index.json 2>/dev/null || true)"
    NODE_VERSION=""
    if [[ -n "$NODE_INDEX" ]]; then
      if command -v jq >/dev/null 2>&1; then
        NODE_VERSION="$(printf '%s' "$NODE_INDEX" | jq -r '[.[] | select(.lts != false)][0].version // .[0].version' 2>/dev/null || true)"
      elif [[ -n "$SYSTEM_NODE" ]]; then
        NODE_VERSION="$(printf '%s' "$NODE_INDEX" | "$SYSTEM_NODE" -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{const j=JSON.parse(d);const l=j.find(x=>x.lts)||j[0];console.log(l.version)}catch(e){}})" || true)"
      elif command -v python3 >/dev/null 2>&1; then
        NODE_VERSION="$(printf '%s' "$NODE_INDEX" | python3 -c "import json,sys;d=json.load(sys.stdin);print(next((x['version'] for x in d if x.get('lts')), d[0]['version']))" 2>/dev/null || true)"
      fi
    fi
    if [[ -n "$NODE_VERSION" ]]; then
      TARBALL="node-${NODE_VERSION}-linux-${NODE_ARCH}.tar.xz"
      if curl -fsSL --max-time 120 "https://nodejs.org/dist/${NODE_VERSION}/${TARBALL}" -o "/tmp/${TARBALL}"; then
        tar -xJf "/tmp/${TARBALL}" -C "$INSTALL_DIR/runtime"
        rm -rf "$INSTALL_DIR/runtime/node"
        mv "$INSTALL_DIR/runtime/node-${NODE_VERSION}-linux-${NODE_ARCH}" "$INSTALL_DIR/runtime/node"
        rm -f "/tmp/${TARBALL}"
        NODE_INSTALLED=1
      fi
    fi
  fi
  if (( ! NODE_INSTALLED )); then
    if [[ -n "$SYSTEM_NODE" ]]; then
      warn "Download failed; linking the system Node.js into the runtime directory."
      mkdir -p "$INSTALL_DIR/runtime/node/bin"
      for tool in node npm npx; do
        tool_path="$(command -v "$tool" || true)"
        [[ -n "$tool_path" ]] && ln -sf "$tool_path" "$INSTALL_DIR/runtime/node/bin/$tool"
      done
    else
      die "Unable to install Node.js. Install node >= 20 and re-run with --skip-runtime."
    fi
  fi
  [[ -x "$RUNTIME_NODE" ]] || die "Node runtime installation failed."
  ok "Isolated runtime: $($RUNTIME_NODE --version) at $INSTALL_DIR/runtime/node"
fi

# ---------------------------------------------------------------------------
# Application files
# ---------------------------------------------------------------------------
step "Application files"
tar -C "$SRC_DIR" \
  --exclude='./.git' --exclude='*/.git' \
  --exclude='*node_modules' \
  --exclude='./backups' \
  --exclude='./.venv' --exclude='*/.venv' \
  --exclude='./.wwebjs_auth' --exclude='*/.wwebjs_auth' \
  --exclude='./uploads' --exclude='*/uploads' \
  --exclude='./.npanel_trash' \
  --exclude='./.env' \
  -cf - . | tar -C "$CORE_DIR" -xf -
mkdir -p "$CORE_DIR/backend/uploads" "$CORE_DIR/backend/data"
ln -sfn "$CORE_DIR/frontend" "$INSTALL_DIR/public"
chmod +x "$CORE_DIR/bin/npanel" "$CORE_DIR/backend/scripts/npanel-bootstrap.js" 2>/dev/null || true
ok "Application copied to $CORE_DIR"

if (( SKIP_APP_DEPS )); then
  warn "Backend dependencies skipped (--skip-app-deps)."
elif [[ -f "$CORE_DIR/backend/package-lock.json" ]]; then
  ( cd "$CORE_DIR/backend" && "$RUNTIME_NODE" "$(dirname "$RUNTIME_NODE")/npm" ci --omit=dev --no-audit --no-fund )
  ok "Backend dependencies installed."
else
  ( cd "$CORE_DIR/backend" && "$RUNTIME_NODE" "$(dirname "$RUNTIME_NODE")/npm" install --omit=dev --no-audit --no-fund )
  ok "Backend dependencies installed."
fi

# ---------------------------------------------------------------------------
# Environment file
# ---------------------------------------------------------------------------
step "Panel configuration"
umask 077
touch "$ENV_FILE"

env_set() {
  local key="$1" value="$2" tmp
  tmp="$(mktemp)"
  awk -v k="$key" -v v="$value" '
    BEGIN { done = 0 }
    $0 ~ "^" k "=" && !done { print k "=" v; done = 1; next }
    $0 ~ "^" k "=" { next }
    { print }
    END { if (!done) print k "=" v }
  ' "$ENV_FILE" > "$tmp" && cat "$tmp" > "$ENV_FILE"
  rm -f "$tmp"
}

env_has() { grep -qE "^$1=" "$ENV_FILE"; }

env_unset() {
  local key="$1" tmp
  tmp="$(mktemp)"
  grep -vE "^$key=" "$ENV_FILE" > "$tmp" || true
  cat "$tmp" > "$ENV_FILE"
  rm -f "$tmp"
}

env_has NODE_ENV || env_set NODE_ENV production
env_has PORT || env_set PORT "$PANEL_PORT"
(( PORT_SET )) && env_set PORT "$PANEL_PORT"
env_has NPANEL_HOST || env_set NPANEL_HOST 0.0.0.0
env_has NPANEL_HOME || env_set NPANEL_HOME "$INSTALL_DIR"
env_has NPANEL_DATA_DIR || env_set NPANEL_DATA_DIR "$INSTALL_DIR/data"
env_has NPANEL_INSTALL_DIR || env_set NPANEL_INSTALL_DIR "$INSTALL_DIR"
env_has NPANEL_CHANNEL || env_set NPANEL_CHANNEL "$PANEL_CHANNEL"
env_has NPANEL_ADMIN_USER || env_set NPANEL_ADMIN_USER "$ADMIN_USER"

if (( PATH_SET )); then
  env_set NPANEL_SECURITY_PATH "$PANEL_PATH"
elif env_has NPANEL_SECURITY_PATH; then
  PANEL_PATH="$(grep -E '^NPANEL_SECURITY_PATH=' "$ENV_FILE" | tail -n1 | cut -d= -f2-)"
else
  env_set NPANEL_SECURITY_PATH "$PANEL_PATH"
fi

random_alnum() {
  local raw
  raw="$(head -c $(( $1 * 2 )) /dev/urandom | base64 | tr -dc 'A-Za-z0-9')"
  printf '%s' "${raw:0:$1}"
}
env_has JWT_SECRET || env_set JWT_SECRET "$(random_alnum 48)"
env_has DB_NAME || env_set DB_NAME "$DB_NAME"
env_has DB_USER || env_set DB_USER "$DB_USER"
env_has DB_PASSWORD || env_set DB_PASSWORD "$DB_PASSWORD"
if (( DB_HOST_SET )); then
  env_unset DB_SOCKET
  env_set DB_HOST "$DB_HOST"
  env_set DB_PORT "$DB_PORT"
elif [[ -n "$DB_SOCKET" ]]; then
  env_set DB_SOCKET "$DB_SOCKET"
elif env_has DB_SOCKET || env_has DB_HOST; then
  : # preserve the existing connection target on upgrade
elif [[ -S /run/mysqld/mysqld.sock ]]; then
  env_set DB_SOCKET /run/mysqld/mysqld.sock
fi
env_has DB_HOST || env_set DB_HOST "$DB_HOST"
env_has DB_PORT || env_set DB_PORT "$DB_PORT"

chmod 600 "$ENV_FILE"
ok "Environment written to $ENV_FILE"

# ---------------------------------------------------------------------------
# Database + admin account
# ---------------------------------------------------------------------------
ADMIN_PASSWORD=""
if (( SKIP_DB )); then
  warn "Database setup skipped (--skip-db). Run: cd $CORE_DIR && node backend/scripts/npanel-bootstrap.js init"
else
  step "Database"
  if ! command -v mysql >/dev/null 2>&1 && ! command -v mariadb >/dev/null 2>&1; then
    pkg_install mariadb-server mariadb-client || true
  fi
  if command -v systemctl >/dev/null 2>&1; then
    for unit in mariadb mysql; do
      if systemctl list-unit-files "$unit.service" >/dev/null 2>&1; then
        systemctl enable --now "$unit" >/dev/null 2>&1 || true
        break
      fi
    done
  fi
  ADMIN_PASSWORD_RAW="$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9#%+=')"
  ADMIN_PASSWORD="${ADMIN_PASSWORD_RAW:0:16}"
  INIT_OUTPUT="$(cd "$CORE_DIR" && NPANEL_ADMIN_PASSWORD="$ADMIN_PASSWORD" NPANEL_ADMIN_USER="$ADMIN_USER" "$RUNTIME_NODE" backend/scripts/npanel-bootstrap.js init 2>&1)" || {
    printf '%s\n' "$INIT_OUTPUT"
    die "Database bootstrap failed. Check DB credentials in $ENV_FILE."
  }
  printf '%s\n' "$INIT_OUTPUT" | grep -v '^{' || true
  if printf '%s\n' "$INIT_OUTPUT" | grep -q '"adminPassword":""'; then
    ADMIN_PASSWORD=""
    warn "Existing admin account kept; password unchanged."
  fi
  ok "Database and admin account ready."
fi

# ---------------------------------------------------------------------------
# systemd service
# ---------------------------------------------------------------------------
step "Service"
if (( NO_SERVICE )); then
  warn "systemd registration skipped (--no-service). Start manually: $RUNTIME_NODE $CORE_DIR/backend/server.js"
else
  UNIT_FILE=/etc/systemd/system/npanel.service
  cat > "$UNIT_FILE" <<EOF
[Unit]
Description=nPanel Control Panel (np-screen)
Documentation=https://npanel.io
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=root
WorkingDirectory=$CORE_DIR
EnvironmentFile=$ENV_FILE
ExecStart=$RUNTIME_NODE $CORE_DIR/backend/server.js
Restart=always
RestartSec=3
LimitNOFILE=65535
StandardOutput=append:$LOG_DIR/panel.log
StandardError=append:$LOG_DIR/panel.log

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable npanel.service >/dev/null 2>&1 || true
  systemctl restart npanel.service || die "npanel.service failed to start. Check: journalctl -u npanel -n 50"
  sleep 1
  systemctl is-active --quiet npanel.service && ok "npanel.service is running." || die "npanel.service did not stay running."
fi

# ---------------------------------------------------------------------------
# CLI registration
# ---------------------------------------------------------------------------
step "Management CLI"
install -m 0755 "$CORE_DIR/bin/npanel" "$INSTALL_DIR/bin/npanel"
if [[ "$INSTALL_DIR" == /usr/local/npanel && -w /usr/local/bin ]]; then
  ln -sf "$INSTALL_DIR/bin/npanel" /usr/local/bin/npanel
  ok "Installed: /usr/local/bin/npanel"
else
  ok "CLI available at: $INSTALL_DIR/bin/npanel"
fi

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
PUBLIC_IP="$(curl -4 -fsS --max-time 3 https://api.ipify.org 2>/dev/null || true)"
if [[ -z "$PUBLIC_IP" ]]; then
  PUBLIC_IP="$(hostname -I 2>/dev/null | awk '{ print $1 }' || true)"
fi
PUBLIC_IP="${PUBLIC_IP:-127.0.0.1}"
PORT_NOW="$(grep -E '^PORT=' "$ENV_FILE" | tail -n1 | cut -d= -f2- || true)"
SECRET_NOW="$(grep -E '^NPANEL_SECURITY_PATH=' "$ENV_FILE" | tail -n1 | cut -d= -f2- || true)"
SUFFIX=""; [[ -n "$SECRET_NOW" ]] && SUFFIX="/$SECRET_NOW"
ADMIN_NOW="$(grep -E '^NPANEL_ADMIN_USER=' "$ENV_FILE" | tail -n1 | cut -d= -f2- || true)"

printf '\n'
printf '%s\n' '=================================================================='
printf '  %s (np-screen) Installed Successfully!\n' "$APP_NAME"
printf '%s\n' '=================================================================='
printf '  External Access URL : http://%s:%s%s/AppNorthAdmin\n' "$PUBLIC_IP" "${PORT_NOW:-$PANEL_PORT}" "$SUFFIX"
printf '  Internal Access URL : http://127.0.0.1:%s%s/AppNorthAdmin\n' "${PORT_NOW:-$PANEL_PORT}" "$SUFFIX"
printf '  Admin Username      : %s\n' "${ADMIN_NOW:-$ADMIN_USER}"
if [[ -n "$ADMIN_PASSWORD" ]]; then
  printf '  Admin Password      : %s\n' "$ADMIN_PASSWORD"
else
  printf '  Admin Password      : (unchanged)\n'
fi
printf '%s\n' '------------------------------------------------------------------'
printf '  Manage panel via CLI: run `npanel` in terminal'
printf '\n%s\n' '=================================================================='
if [[ -n "$ADMIN_PASSWORD" ]]; then
  printf '%s\n' 'Store the password now; it is not shown again.'
fi
