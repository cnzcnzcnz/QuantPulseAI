#!/usr/bin/env bash
# ============================================================
# QuantPulse AI — Linux/Ubuntu Launcher
# Handles first-time setup + daily start automatically.
# ============================================================

set -e  # Exit on error

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
VENV="$BACKEND/.venv"
PYTHON="$VENV/bin/python"
PIP="$VENV/bin/pip"
HTML="$ROOT/quantpulse_ai_quantitative_market_social_intel_terminal.html"
PORT=8000
URL="http://localhost:$PORT"

# ── Color codes ─────────────────────────────────────────────────────────────
CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
GRAY='\033[0;90m'
WHITE='\033[0;37m'
RESET='\033[0m'

# ── Helper functions ────────────────────────────────────────────────────────
print_header() {
    clear
    echo -e "${CYAN}"
    echo "  ██████╗ ██╗   ██╗ █████╗ ███╗   ██╗████████╗"
    echo "  ██╔═══██╗██║   ██║██╔══██╗████╗  ██║╚══██╔══╝"
    echo "  ██║   ██║██║   ██║███████║██╔██╗ ██║   ██║   "
    echo "  ██║▄▄ ██║██║   ██║██╔══██║██║╚██╗██║   ██║   "
    echo "  ╚██████╔╝╚██████╔╝██║  ██║██║ ╚████║   ██║   "
    echo "   ╚══▀▀═╝  ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═══╝   ╚═╝  "
    echo -e "   ${GRAY}PULSE AI  —  BYOK v2.6  —  Linux Launcher${RESET}"
    echo ""
}

print_step() { echo -e "${WHITE}  ► $1${RESET}"; }
print_ok()   { echo -e "${GREEN}    ✔ $1${RESET}"; }
print_warn() { echo -e "${YELLOW}    ⚠ $1${RESET}"; }
print_fail() { echo -e "${RED}    ✘ $1${RESET}"; }
print_info() { echo -e "${GRAY}    · $1${RESET}"; }

fail_exit() {
    print_fail "$1"
    echo ""
    echo -e "${GRAY}  Press Enter to close...${RESET}"
    read -r
    exit 1
}

# ── Step 0: Show header ─────────────────────────────────────────────────────
print_header

# ── Step 1: Locate Python ───────────────────────────────────────────────────
print_step "Checking Python..."

SYSTEM_PYTHON=""
if command -v python3 &> /dev/null; then
    SYSTEM_PYTHON="python3"
elif command -v python &> /dev/null; then
    SYSTEM_PYTHON="python"
fi

if [[ -z "$SYSTEM_PYTHON" ]]; then
    fail_exit "Python not found. Install Python 3.11+ using: sudo apt install python3 python3-venv python3-pip"
fi

# Verify version >= 3.11
VERSION=$($SYSTEM_PYTHON --version 2>&1 | grep -oP '\d+\.\d+')
MAJOR=$(echo "$VERSION" | cut -d. -f1)
MINOR=$(echo "$VERSION" | cut -d. -f2)

if [[ "$MAJOR" -lt 3 ]] || { [[ "$MAJOR" -eq 3 ]] && [[ "$MINOR" -lt 11 ]]; }; then
    fail_exit "Python $VERSION found, need 3.11+. Install via: sudo apt install python3.11"
fi

print_ok "Found: Python $VERSION  ($SYSTEM_PYTHON)"

# ── Step 1b: Ensure build tools are present (prevents slow source compilation) ─
print_step "Checking build tools..."

MISSING_TOOLS=()
command -v gcc   &> /dev/null || MISSING_TOOLS+=("gcc")
command -v make  &> /dev/null || MISSING_TOOLS+=("make")
python3 -c "import _lzma" &> /dev/null || MISSING_TOOLS+=("liblzma-dev")

if [[ ${#MISSING_TOOLS[@]} -gt 0 ]]; then
    print_warn "Some build tools are missing: ${MISSING_TOOLS[*]}"
    print_info "Installing build dependencies (requires sudo, one-time only)..."
    sudo apt-get install -y --no-install-recommends \
        gcc make python3-dev \
        libhdf5-dev liblzma-dev libbz2-dev \
        2>&1 | tail -3
    if [[ $? -ne 0 ]]; then
        print_warn "Could not install build tools. Compilation may be slow or fail."
    else
        print_ok "Build tools ready"
    fi
else
    print_ok "Build tools present"
fi

# ── Step 2: Create virtual environment if missing ───────────────────────────
print_step "Checking virtual environment..."

if [[ ! -f "$PYTHON" ]]; then
    print_info "Creating .venv (first-time setup, ~30 seconds)..."
    $SYSTEM_PYTHON -m venv "$VENV" > /dev/null 2>&1
    if [[ ! -f "$PYTHON" ]]; then
        fail_exit "Failed to create virtual environment in $VENV"
    fi
    # Ensure pip is available
    "$PYTHON" -m ensurepip --upgrade > /dev/null 2>&1
    print_ok "Created .venv"
else
    print_ok ".venv exists"
fi

# ── Step 3: Install / upgrade dependencies if needed ───────────────────────
print_step "Checking Python dependencies..."

REQUIREMENTS="$BACKEND/requirements.txt"
STAMP="$VENV/.install_stamp"

NEEDS_INSTALL=false

if [[ ! -f "$STAMP" ]]; then
    NEEDS_INSTALL=true
    print_info "First-time install — this takes ~2 minutes..."
elif [[ "$REQUIREMENTS" -nt "$STAMP" ]]; then
    NEEDS_INSTALL=true
    print_info "requirements.txt changed, updating packages..."
fi

if $NEEDS_INSTALL; then
    print_info "Upgrading pip..."
    "$PYTHON" -m pip install --upgrade pip
    if [[ $? -ne 0 ]]; then
        fail_exit "pip upgrade failed. Check your internet connection."
    fi
    
    print_info "Installing packages from requirements.txt..."
    "$PIP" install -r "$REQUIREMENTS"
    if [[ $? -ne 0 ]]; then
        fail_exit "pip install failed. Check requirements.txt or your internet connection."
    fi
    
    # Write stamp only after successful install
    date > "$STAMP"
    print_ok "Dependencies installed"
else
    print_ok "Dependencies up to date"
fi

# ── Step 4: Install uv / uvx for TradingView MCP server ────────────────────
print_step "Checking uv (TradingView MCP runtime)..."

UV_EXE="$VENV/bin/uv"

if [[ ! -f "$UV_EXE" ]]; then
    print_info "Installing uv into .venv..."
    "$PYTHON" -m pip install --quiet uv > /dev/null 2>&1
fi

if [[ -f "$UV_EXE" ]]; then
    print_ok "uv available: $UV_EXE"
    # Warm-up: pre-fetch tradingview-mcp-server
    print_info "Pre-fetching TradingView MCP package (cached after first run)..."
    "$UV_EXE" tool install tradingview-mcp-server > /dev/null 2>&1 || true
    if "$UV_EXE" tool list 2>/dev/null | grep -q "tradingview-mcp-server"; then
        print_ok "tradingview-mcp-server ready"
    else
        print_warn "Could not pre-fetch tradingview-mcp-server (offline?). MCP features may be limited."
    fi
else
    print_warn "uv not available. TradingView MCP features will be disabled. Direct OpenAI mode still works."
fi

# ── Step 5: Check if port 8000 is already in use ───────────────────────────
print_step "Checking port $PORT..."

PORT_IN_USE=false
if ss -tuln 2>/dev/null | grep -q ":$PORT "; then
    PORT_IN_USE=true
elif netstat -tuln 2>/dev/null | grep -q ":$PORT "; then
    PORT_IN_USE=true
elif nc -z localhost $PORT 2>/dev/null; then
    PORT_IN_USE=true
fi

if $PORT_IN_USE; then
    print_ok "Backend already running on port $PORT — skipping start"
else
    # ── Step 6: Start FastAPI backend in a new terminal ────────────────────
    print_step "Starting QuantPulse backend (port $PORT)..."
    
    BACKEND_CMD="cd '$BACKEND' && '$PYTHON' -m uvicorn server:app --host 127.0.0.1 --port $PORT --log-level warning"
    
    # Try different terminal emulators
    if command -v gnome-terminal &> /dev/null; then
        gnome-terminal --title="QuantPulse Backend" -- bash -c "$BACKEND_CMD; exec bash" &
    elif command -v xterm &> /dev/null; then
        xterm -T "QuantPulse Backend" -e bash -c "$BACKEND_CMD; bash" &
    elif command -v konsole &> /dev/null; then
        konsole --title "QuantPulse Backend" -e bash -c "$BACKEND_CMD; bash" &
    else
        # Fallback: run in background without new window
        print_warn "No terminal emulator found. Starting backend in background..."
        (cd "$BACKEND" && "$PYTHON" -m uvicorn server:app --host 127.0.0.1 --port $PORT --log-level warning > /dev/null 2>&1 &)
    fi
    
    # Wait for backend to respond (up to 15 seconds)
    print_info "Waiting for backend to start"
    ATTEMPTS=0
    BACKEND_UP=false
    
    while [[ $ATTEMPTS -lt 30 ]]; do
        sleep 0.5
        if curl -s "$URL/" > /dev/null 2>&1; then
            BACKEND_UP=true
            break
        fi
        ATTEMPTS=$((ATTEMPTS + 1))
        if [[ $((ATTEMPTS % 4)) -eq 0 ]]; then
            echo -n "."
        fi
    done
    echo ""
    
    if $BACKEND_UP; then
        print_ok "Backend is up at $URL"
    else
        print_warn "Backend did not respond in time. App will open anyway (direct OpenAI mode will still work)."
    fi
fi

# ── Step 7: Create .env if missing ─────────────────────────────────────────
ENV_FILE="$BACKEND/.env"
ENV_EXAMPLE="$BACKEND/.env.example"
if [[ ! -f "$ENV_FILE" ]] && [[ -f "$ENV_EXAMPLE" ]]; then
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    print_info "Created backend/.env from .env.example"
fi

# ── Step 8: Open the app ───────────────────────────────────────────────────
print_step "Opening QuantPulse AI in your browser..."

if [[ ! -f "$HTML" ]]; then
    fail_exit "HTML file not found: $HTML"
fi

# Open in default browser
if command -v xdg-open &> /dev/null; then
    xdg-open "$HTML" &
elif command -v firefox &> /dev/null; then
    firefox "$HTML" &
elif command -v google-chrome &> /dev/null; then
    google-chrome "$HTML" &
else
    print_warn "No browser command found. Please open manually: file://$HTML"
fi

print_ok "Browser opened"

# ── Done ───────────────────────────────────────────────────────────────────
echo ""
echo -e "${CYAN}  ════════════════════════════════════════════════${RESET}"
echo -e "${GREEN}   QuantPulse AI is running!${RESET}"
echo ""
echo -e "${WHITE}   Browser :  file://$HTML${RESET}"
echo -e "${WHITE}   Backend :  $URL${RESET}"
echo -e "${WHITE}   API Docs:  $URL/docs${RESET}"
echo ""
echo -e "${GRAY}   To stop the backend, close the QuantPulse Backend terminal.${RESET}"
echo -e "${CYAN}  ════════════════════════════════════════════════${RESET}"
echo ""
echo -e "${GRAY}  Press Enter to close this launcher...${RESET}"
read -r
