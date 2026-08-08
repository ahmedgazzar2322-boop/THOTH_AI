# YOUSSEF COMMAND CENTER (THOTH_AI) — MASTER ARCHITECTURE SPECIFICATION

## System Overview
THOTH_AI is a local, privacy-first automation engine running on Windows. It exposes a local Express server on port 3000 accessible via home Wi-Fi (`http://192.168.1.12:3000`) for mobile app access, integrated with background Python daemons for trade execution, WhatsApp monitoring, and PC activity tracking.

---

## 1. Directory Structure & Environment
* Root Directory: `C:\THOTH_AI`
* Static Web Dashboard: `C:\THOTH_AI\public` (`index.html`, `styles.css`, `app.js`)
* Data Vaults: `C:\THOTH_AI\data` (`trade_journal.json`, `pc_activity.json`, `whatsapp_chats.json`, `expenses_db.json`, `calendar_db.json`, `loyalty_db.json`)
* Document Outputs: `C:\THOTH_AI\outputs`

---

## 2. Server Configuration (`server.js`)
* Tech Stack: Node.js + Express + WebSocket (`ws`)
* Port: `3000` (Listening on `0.0.0.0`)
* Local Network URL: `http://192.168.1.12:3000` (Static Local IP)
* Endpoints:
  - `GET /api/status` -> Responds `{"status": "ONLINE", "port": 3000}`
  - `POST /api/trade/buy` -> Spawns `python stock_tracker.py buy <SYMBOL> <SHARES> <PRICE>`
  - `POST /api/trade/sell` -> Spawns `python stock_tracker.py sell <SYMBOL> <SHARES> <PRICE>`
  - `GET /api/trade/journal` -> Returns contents of `data/trade_journal.json`

---

## 3. Background Python Daemons
1. `stock_tracker.py`: Realized/unrealized P&L trade calculations, stock data fetching, trade journal manager.
2. `whatsapp_daemon.py`: Headless browser/Web API automated message processor & responder.
3. `pc_tracker.py`: System process, window title, and uptime diagnostic logger.
4. `global_listener.py`: Native Windows keyboard/shortcut event trigger (via `pynput`).

---

## 4. Windows Startup & Persistent Execution
* Launch File: `C:\THOTH_AI\start_all.ps1`
* Execution Protocol: Launched automatically via `shell:startup` with `-WindowStyle Hidden`.
* Away / Overnight State:
  - Windows Sleep: **DISABLED** (Set to "Never").
  - Screen Timeout: **5 minutes**.
  - Secure Lock: `Win + L` active (Server and daemons remain 100% operational in background).

---

## 5. Diagnostic Verification
To verify full system integrity (47/47 tests passing), run in PowerShell:
`powershell -ExecutionPolicy Bypass -File C:\THOTH_AI\test_all_components.ps1`
