# QuantPulse AI — Desktop Launcher Guide

## ✨ You have a **2-click launcher** ready!

### Windows

1. **Double-click** `Launch QuantPulse.bat` in this folder
2. Wait ~1-2 minutes on first run (installs Python dependencies)
3. **Done!** The app opens in your browser and backend starts automatically.

### Linux / Ubuntu

```bash
# Make the script executable (first time only)
chmod +x launch-quantpulse.sh

# Run the launcher
./launch-quantpulse.sh
```

Or double-click `launch-quantpulse.sh` in your file manager (right-click → Properties → Permissions → "Allow executing file as program" if needed).

---

## What the launcher does

### First Run (one-time setup, ~2 minutes)
- ✅ Checks Python 3.11+ is installed on your system
- ✅ Creates a `.venv` virtual environment in `backend/` folder
- ✅ Installs all Python packages (FastAPI, pandas, OpenAI, Firebase, etc.)
- ✅ Pre-fetches Community TradingView MCP server (`uv` tool)
- ✅ Creates `backend/.env` from `.env.example`
- ✅ Starts the backend on http://localhost:8000
- ✅ Opens the HTML app in your default browser

### Every subsequent run (~5 seconds)
- ✅ Skips setup (already done)
- ✅ Checks port 8000 isn't already running
- ✅ Starts backend
- ✅ Opens browser

---

## What you'll see

When you run the launcher, two windows appear:

1. **Launcher window** (this closes after launch)
   - Shows setup progress with green ✔ checkmarks
   - Tells you the backend URL and API docs link
   - Press any key to close it after reading

2. **Backend window** (keeps running in background)
   - Title: `QuantPulse Backend`
   - Shows backend logs (HTTP requests, MCP calls, etc.)
   - **Don't close this** while using the app
   - Close it to stop the backend when you're done

3. **Your browser**
   - Opens the HTML file automatically
   - Works immediately in Direct OpenAI mode
   - Switch to Backend mode in settings to use TradingView MCP features

---

## Troubleshooting

### Common Issues (All Platforms)

### "Python not found"
**Windows:** Install Python 3.11+ from [python.org/downloads](https://www.python.org/downloads/) and re-run.

**Linux/Ubuntu:**
```bash
sudo apt update
sudo apt install python3.11 python3.11-venv python3-pip
```

### "pip install failed"
Check your internet connection. The launcher needs to download ~200MB of packages on first run.

### Backend window shows errors
Check the error message. Common causes:
- Port 8000 already in use → Close other apps using that port: `lsof -ti:8000 | xargs kill` (Linux) or Task Manager (Windows)
- Missing packages → Delete `backend/.venv` folder and re-run launcher
- Firewall blocking → Allow Python through firewall

### Browser doesn't open automatically
Manually open `quantpulse_ai_quantitative_market_social_intel_terminal.html` in your browser.

### "tradingview-mcp-server not available"
The launcher will warn but the app still works in Direct OpenAI mode. MCP features require `uv` to be installed (launcher installs it automatically).

**Linux note:** If the launcher can't find a terminal emulator (gnome-terminal, xterm, konsole), the backend will run in the background. Check if it's running: `ps aux | grep uvicorn`

---

## Configuration

### OpenAI API Key
1. Click **AI & Backend Settings** in the app
2. Paste your `sk-...` key
3. Click **Fetch Live Models**
4. Select models
5. Set **Routing Mode** to `FastAPI + Community TV MCP Backend`
6. **Save Settings Locally**

### Firebase (optional multi-device sync)
1. Get Firebase project credentials from [console.firebase.google.com](https://console.firebase.google.com)
2. Download service account JSON → save as `backend/serviceAccountKey.json`
3. Set `FIREBASE_SERVICE_ACCOUNT=serviceAccountKey.json` in `backend/.env`
4. Paste Web App Config JSON into app settings → Firebase Config field

---

## File Structure After Setup

```
QuantPulse/
├── Launch QuantPulse.bat       ← Double-click this!
├── launcher.ps1                 ← PowerShell launcher script
├── quantpulse_ai...html         ← The app (opens in browser)
├── backend/
│   ├── .venv/                   ← Virtual environment (created by launcher)
│   ├── .env                     ← Settings (created from .env.example)
│   ├── server.py                ← FastAPI backend
│   ├── requirements.txt         ← Python dependencies
│   └── services/                ← Backend modules
└── frontend/
    └── js/                      ← Frontend modules (extracted, not yet integrated)
```

---

## Uninstall / Clean Up

To completely remove QuantPulse:
1. Delete the entire `QuantPulse` folder
2. (Optional) Clear browser data for `file://` protocol to wipe localStorage + IndexedDB

To reset just the Python environment:
1. Delete `backend\.venv` folder
2. Re-run `Launch QuantPulse.bat` — it will reinstall

---

## Advanced: Run Backend Only (Without Launcher)

**Windows:**
```powershell
cd C:\Users\USER\Documents\QuantPulse\backend
.\.venv\Scripts\Activate.ps1
python server.py
```

**Linux/Ubuntu:**
```bash
cd ~/QuantPulse/backend
source .venv/bin/activate
python server.py
```

Or using uvicorn directly:
```bash
uvicorn server:app --reload --port 8000
```

Then open the HTML file manually in your browser.

---

## Need Help?

Check these files:
- `README.md` — Full project architecture and API reference
- `QUICKSTART.md` — 5-minute quick start guide (alternative to launcher)
- `backend/.env.example` — Environment variable template

The launcher logs everything it does — read the green ✔ and red ✘ messages to diagnose issues.