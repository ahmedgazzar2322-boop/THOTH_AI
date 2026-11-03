# YOUSSEF COMMAND CENTER (THOTH_AI) — MASTER ARCHITECTURE SPECIFICATION

## System Overview
THOTH_AI is a 24/7 local, privacy-first automation and quant trading engine deployed on Raspberry Pi 4 (Linux ARM64). It exposes a local Express server on port 3000 accessible across the home network, integrated with background Python daemons for trade execution, WhatsApp monitoring, and quant intelligence.

---

## 1. Directory Structure & Environment
* Pi Master Directory: `~/THOTH_AI`
* Static Web Dashboard: `public` (`index.html`, `styles.css`, `app.js`)
* Data Vaults: `data` (`trade_journal.json`, `pc_activity.json`, `whatsapp_chats.json`, `expenses_db.json`, `calendar_db.json`, `loyalty_db.json`)
* Document Outputs: `outputs`

---

## 2. Server Configuration (`server.js`)
* Tech Stack: Node.js + Express + WebSocket (`ws`)
* Port: `3000` (Listening on `0.0.0.0`)
* Access URL: `http://<RASPBERRY_PI_IP>:3000`
* Service: Managed via systemd service (`thoth-ai.service`) on Raspberry Pi

---

## 3. Raspberry Pi 24/7 Execution & Controls
* Service Unit: `/etc/systemd/system/thoth-ai.service`
* Commands:
  - Check Status: `sudo systemctl status thoth-ai`
  - Restart: `sudo systemctl restart thoth-ai`
  - Live Logs: `sudo journalctl -u thoth-ai -f`
