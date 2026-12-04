# ============================================================
# QuantPulse AI — Windows Launcher
# Handles first-time setup + daily start automatically.
# ============================================================

$ErrorActionPreference = "Stop"
$ROOT    = $PSScriptRoot
$BACKEND = Join-Path $ROOT "backend"
$VENV    = Join-Path $BACKEND ".venv"
$PYTHON  = Join-Path $VENV "Scripts\python.exe"
$PIP     = Join-Path $VENV "Scripts\pip.exe"
$HTML    = Join-Path $ROOT "quantpulse_ai_quantitative_market_social_intel_terminal.html"
$PORT    = 8000
$URL     = "http://localhost:$PORT"

# ── Colour helpers ─────────────────────────────────────────────────────────────
function Write-Header {
    Clear-Host
    Write-Host ""
    Write-Host "  ██████╗ ██╗   ██╗ █████╗ ███╗   ██╗████████╗" -ForegroundColor Cyan
    Write-Host "  ██╔═══██╗██║   ██║██╔══██╗████╗  ██║╚══██╔══╝" -ForegroundColor Cyan
    Write-Host "  ██║   ██║██║   ██║███████║██╔██╗ ██║   ██║   " -ForegroundColor Cyan
    Write-Host "  ██║▄▄ ██║██║   ██║██╔══██║██║╚██╗██║   ██║   " -ForegroundColor Cyan
    Write-Host "  ╚██████╔╝╚██████╔╝██║  ██║██║ ╚████║   ██║   " -ForegroundColor Cyan
    Write-Host "   ╚══▀▀═╝  ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═══╝   ╚═╝  " -ForegroundColor Cyan
    Write-Host "   PULSE AI  —  BYOK v2.6  —  Windows Launcher  " -ForegroundColor DarkCyan
    Write-Host ""
}

function Write-Step { param([string]$msg) Write-Host "  ► $msg" -ForegroundColor White }
function Write-Ok   { param([string]$msg) Write-Host "    ✔ $msg" -ForegroundColor Green }
function Write-Warn { param([string]$msg) Write-Host "    ⚠ $msg" -ForegroundColor Yellow }
function Write-Fail { param([string]$msg) Write-Host "    ✘ $msg" -ForegroundColor Red }
function Write-Info { param([string]$msg) Write-Host "    · $msg" -ForegroundColor DarkGray }

function Pause-OnFail {
    param([string]$msg)
    Write-Fail $msg
    Write-Host ""
    Write-Host "  Press any key to close..." -ForegroundColor DarkGray
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
    exit 1
}

# ── Step 0: Show header ────────────────────────────────────────────────────────
Write-Header

# ── Step 1: Locate Python ─────────────────────────────────────────────────────
Write-Step "Checking Python..."

$SYSTEM_PYTHON = $null

# Try the known path first (from your machine)
if (Test-Path "C:\Python313\python.exe") {
    $SYSTEM_PYTHON = "C:\Python313\python.exe"
}

# Fall back to PATH lookup
if (-not $SYSTEM_PYTHON) {
    $found = Get-Command python -ErrorAction SilentlyContinue
    if ($found) { $SYSTEM_PYTHON = $found.Source }
}

# Try py launcher (Windows Python Launcher)
if (-not $SYSTEM_PYTHON) {
    $found = Get-Command py -ErrorAction SilentlyContinue
    if ($found) { $SYSTEM_PYTHON = "py" }
}

if (-not $SYSTEM_PYTHON) {
    Pause-OnFail "Python not found. Install Python 3.11+ from https://python.org and re-run."
}

# Verify version >= 3.11
$verStr = & $SYSTEM_PYTHON --version 2>&1
if ($verStr -match "Python (\d+)\.(\d+)") {
    $major = [int]$Matches[1]; $minor = [int]$Matches[2]
    if ($major -lt 3 -or ($major -eq 3 -and $minor -lt 11)) {
        Pause-OnFail "Python $major.$minor found, need 3.11+. Download from https://python.org"
    }
}
Write-Ok "Found: $verStr  ($SYSTEM_PYTHON)"


# ── Step 2: Create virtual environment if missing ──────────────────────────────
Write-Step "Checking virtual environment..."

if (-not (Test-Path $PYTHON)) {
    Write-Info "Creating .venv (first-time setup, ~30 seconds)..."
    & $SYSTEM_PYTHON -m venv $VENV 2>&1 | Out-Null
    if (-not (Test-Path $PYTHON)) {
        Pause-OnFail "Failed to create virtual environment in $VENV"
    }
    # Ensure pip is available in the venv
    & $PYTHON -m ensurepip --upgrade 2>&1 | Out-Null
    Write-Ok "Created .venv"
} else {
    Write-Ok ".venv exists"
}


# ── Step 3: Install / upgrade dependencies if needed ──────────────────────────
Write-Step "Checking Python dependencies..."

$REQUIREMENTS = Join-Path $BACKEND "requirements.txt"
$STAMP        = Join-Path $VENV ".install_stamp"

$needsInstall = $false

if (-not (Test-Path $STAMP)) {
    $needsInstall = $true
    Write-Info "First-time install — this takes ~2 minutes..."
} else {
    # Re-install if requirements.txt is newer than stamp
    $reqTime   = (Get-Item $REQUIREMENTS).LastWriteTime
    $stampTime = (Get-Item $STAMP).LastWriteTime
    if ($reqTime -gt $stampTime) {
        $needsInstall = $true
        Write-Info "requirements.txt changed, updating packages..."
    }
}

if ($needsInstall) {
    # cd into backend first — avoids the & $PYTHON path quoting issue on Windows
    Push-Location $BACKEND

    Write-Info "Upgrading pip..."
    .\.venv\Scripts\python.exe -m pip install --upgrade pip
    if ($LASTEXITCODE -ne 0) {
        Pop-Location
        Pause-OnFail "pip upgrade failed. Check your internet connection."
    }

    Write-Info "Installing packages from requirements.txt..."
    .\.venv\Scripts\pip.exe install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        Pop-Location
        Pause-OnFail "pip install failed. Check requirements.txt or your internet connection."
    }

    Pop-Location

    # Only write stamp after a confirmed successful install
    Get-Date | Out-File $STAMP -Encoding utf8
    Write-Ok "Dependencies installed"
} else {
    Write-Ok "Dependencies up to date"
}


# ── Step 4: Install uv / uvx for TradingView MCP server ───────────────────────
Write-Step "Checking uv (TradingView MCP runtime)..."

$UV_EXE = Join-Path $VENV "Scripts\uv.exe"

if (-not (Test-Path $UV_EXE)) {
    Write-Info "Installing uv into .venv..."
    & $PYTHON -m pip install --quiet uv 2>&1 | Out-Null
}

if (Test-Path $UV_EXE) {
    Write-Ok "uv available: $UV_EXE"
    # Warm-up: pre-fetch tradingview-mcp-server into uv cache silently
    Write-Info "Pre-fetching TradingView MCP package (cached after first run)..."
    $uvWarm = Start-Process -FilePath $UV_EXE `
        -ArgumentList "tool", "install", "--quiet", "tradingview-mcp-server" `
        -NoNewWindow -Wait -PassThru 2>$null
    if ($uvWarm.ExitCode -eq 0) {
        Write-Ok "tradingview-mcp-server ready"
    } else {
        Write-Warn "Could not pre-fetch tradingview-mcp-server (offline?). MCP features may be limited."
    }
} else {
    Write-Warn "uv not available. TradingView MCP features will be disabled. Direct OpenAI mode still works."
}


# ── Step 5: Check if port 8000 is already in use ──────────────────────────────
Write-Step "Checking port $PORT..."

$portInUse = $false
try {
    $tcpConnection = New-Object System.Net.Sockets.TcpClient
    $tcpConnection.Connect("127.0.0.1", $PORT)
    $tcpConnection.Close()
    $portInUse = $true
} catch {}

if ($portInUse) {
    Write-Ok "Backend already running on port $PORT — skipping start"
} else {
    # ── Step 6: Start FastAPI backend in a new window ─────────────────────────
    Write-Step "Starting QuantPulse backend (port $PORT)..."

    # Use relative path consistently (avoids quoting issues on Windows)
    $backendCmd = "cd /d `"$BACKEND`" && .\.venv\Scripts\python.exe -m uvicorn server:app --host 127.0.0.1 --port $PORT --log-level warning"

    Start-Process -FilePath "cmd.exe" `
        -ArgumentList "/k title QuantPulse Backend && $backendCmd" `
        -WindowStyle Normal

    # Wait for backend to respond (up to 15 seconds)
    Write-Info "Waiting for backend to start"
    $attempts = 0
    $backendUp = $false

    while ($attempts -lt 30) {
        Start-Sleep -Milliseconds 500
        try {
            $resp = Invoke-WebRequest -Uri "$URL/" -TimeoutSec 1 -UseBasicParsing -ErrorAction Stop
            if ($resp.StatusCode -eq 200) {
                $backendUp = $true
                break
            }
        } catch {}
        $attempts++
        if ($attempts % 4 -eq 0) { Write-Host "    ." -NoNewline -ForegroundColor DarkGray }
    }
    Write-Host ""

    if ($backendUp) {
        Write-Ok "Backend is up at $URL"
    } else {
        Write-Warn "Backend did not respond in time. App will open anyway (direct OpenAI mode will still work)."
    }
}


# ── Step 7: Create .env if missing ────────────────────────────────────────────
$envFile    = Join-Path $BACKEND ".env"
$envExample = Join-Path $BACKEND ".env.example"
if (-not (Test-Path $envFile) -and (Test-Path $envExample)) {
    Copy-Item $envExample $envFile
    Write-Info "Created backend/.env from .env.example"
}


# ── Step 8: Open the app ──────────────────────────────────────────────────────
Write-Step "Opening QuantPulse AI in your browser..."

if (-not (Test-Path $HTML)) {
    Pause-OnFail "HTML file not found: $HTML"
}

Start-Process $HTML
Write-Ok "Browser opened"


# ── Done ──────────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "  ════════════════════════════════════════════════" -ForegroundColor DarkCyan
Write-Host "   QuantPulse AI is running!" -ForegroundColor Green
Write-Host ""
Write-Host "   Browser :  file://$HTML" -ForegroundColor White
Write-Host "   Backend :  $URL" -ForegroundColor White
Write-Host "   API Docs:  $URL/docs" -ForegroundColor White
Write-Host ""
Write-Host "   To stop the backend, close the QuantPulse Backend window." -ForegroundColor DarkGray
Write-Host "  ════════════════════════════════════════════════" -ForegroundColor DarkCyan
Write-Host ""
Write-Host "  Press any key to close this launcher..." -ForegroundColor DarkGray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
