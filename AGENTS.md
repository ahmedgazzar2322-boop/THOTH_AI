# AHMED ELGAZZAR COMMAND CENTER (THOTH_AI) — MASTER ARCHITECTURE SPECIFICATION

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

---

## 4. Confluence Scanner Master Architecture & Anti-Bleeding Rules
* Full Architecture Specification: Refer to `CONFLUENCE_MASTER_SPECIFICATION.md` for complete technical details.

### Strict Institutional Laws to Stop Capital Bleed on EGX:
1. **Never Trade Narrow Scalps**: Real round-trip friction is 1.1%–1.5%. Micro-scalps (+2.5% target / -1.8% stop) have an inverted <0.4:1 real risk-reward. All speculative swing setups must target +10% to +25% on multi-week time horizons to outrun friction.
2. **Never Concentrate via Narrow Stops**: Narrow stops (-1.8%) trick CAR formulas into sizing >80% of account equity in a single stock. Maximum position cap is strictly 20% of equity.
3. **Never Buy at the 10:00–10:15 AM Opening Surge**: Early morning volume is retail FOMO meeting institutional block distribution.
4. **Never Buy During Margin Liquidation Windows**: 12:30 PM–01:30 PM is broker margin-call forced dumping (بيع جبري). Technical support levels fail during margin cascades.
5. **No Illiquid Small-Cap Automated Stops**: Restrict high-conviction automation strictly to top 20–30 liquid EGX names. Thin order books trigger catastrophic slippage.
6. **Beware Tape Painting (المضاربين)**: Operators paint ticks to trigger retail RVOL/breakout screeners.
7. **Opportunity Cost Law**: EGP risk-free cash/T-Bills yield >20%–24% net. High-effort, high-risk equity setups that yield <1.0% net are economically irrational.

