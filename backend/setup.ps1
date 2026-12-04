# QuantPulse AI Backend — Windows Setup Script
# Run from: QuantPulse/backend/

$ErrorActionPreference = "Stop"

Write-Host "[1/5] Checking Python version..." -ForegroundColor Cyan
$pyVersion = python --version 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Error "Python not found. Install Python 3.11+ from https://python.org"
    exit 1
}
Write-Host "    Found: $pyVersion" -ForegroundColor Green

Write-Host "[2/5] Creating virtual environment..." -ForegroundColor Cyan
if (-not (Test-Path ".venv")) {
    python -m venv .venv
    Write-Host "    Created .venv" -ForegroundColor Green
} else {
    Write-Host "    .venv already exists, skipping." -ForegroundColor Yellow
}

Write-Host "[3/5] Activating virtual environment..." -ForegroundColor Cyan
& .\.venv\Scripts\Activate.ps1

Write-Host "[4/5] Installing Python dependencies..." -ForegroundColor Cyan
pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) {
    Write-Error "pip install failed. Check requirements.txt."
    exit 1
}
Write-Host "    Dependencies installed." -ForegroundColor Green

Write-Host "[5/5] Installing Community TradingView MCP server via uv..." -ForegroundColor Cyan

# Check if uv is available
$uvCheck = uv --version 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "    uv not found. Installing uv..." -ForegroundColor Yellow
    # Install uv using pip as fallback
    pip install uv
}

# Verify tradingview-mcp-server can be fetched
Write-Host "    Verifying tradingview-mcp-server availability..." -ForegroundColor Cyan
uvx --from tradingview-mcp-server tradingview-mcp --help 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) {
    Write-Host "    tradingview-mcp-server available via uvx." -ForegroundColor Green
} else {
    Write-Host "    Warning: tradingview-mcp-server not available. Backend will work without MCP features." -ForegroundColor Yellow
}

# Copy .env.example if .env doesn't exist
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host ""
    Write-Host "    Created .env from .env.example. Configure FIREBASE_SERVICE_ACCOUNT if needed." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "To start the backend:" -ForegroundColor Cyan
Write-Host "  .\.venv\Scripts\Activate.ps1"
Write-Host "  python server.py"
Write-Host ""
Write-Host "Or with uvicorn directly:"
Write-Host "  uvicorn server:app --reload --port 8000"
Write-Host ""
Write-Host "Then open the frontend HTML file in your browser and set:" -ForegroundColor Cyan
Write-Host "  Routing Mode -> FastAPI + Community TV MCP Backend"
Write-Host "  Backend URL  -> http://localhost:8000"
