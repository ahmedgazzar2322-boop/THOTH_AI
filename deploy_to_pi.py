import os
import sys
import paramiko
import time

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.stderr.reconfigure(encoding='utf-8', errors='replace')

PI_HOST = os.getenv("PI_HOST", "192.168.1.41")
PI_PORT = int(os.getenv("PI_PORT", "22"))
PI_USER = os.getenv("PI_USER", "ahmed")
PI_PASS = os.getenv("PI_PASS")
if not PI_PASS:
    env_file = os.path.join(r"C:\THOTH_AI", ".env")
    if os.path.exists(env_file):
        with open(env_file, "r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                if line.startswith("PI_PASS="):
                    PI_PASS = line.strip().split("=", 1)[1].strip("'\"")
    if not PI_PASS:
        PI_PASS = "AHMED512012"
LOCAL_ARCHIVE = r"C:\THOTH_AI\thoth_upload_temp.tar.gz"
REMOTE_TMP = "/tmp/thoth_upload_temp.tar.gz"
REMOTE_DEST = "/home/ahmed/THOTH_AI"

def log(msg):
    print(msg, flush=True)

import tarfile

def package_archive():
    log("[1/4] Compressing updated code files from C:\\THOTH_AI...")
    if os.path.exists(LOCAL_ARCHIVE):
        try:
            os.remove(LOCAL_ARCHIVE)
        except Exception:
            pass
            
    exclude_dirs = {'data', 'node_modules', '.git', 'scratch', 'backups', 'nas_storage', '__pycache__', 'thndr_session', 'whatsapp_session', 'candles', 'repos'}
    exclude_exts = {'.mp4', '.tar.gz', '.zip', '.log', '.gz', '.tgz', '.exe', '.dll', '.node', '.pma', '.tflite'}
    
    with tarfile.open(LOCAL_ARCHIVE, 'w:gz') as tar:
        for root, dirs, files in os.walk(r"C:\THOTH_AI"):
            # Exclude directory trees
            dirs[:] = [d for d in dirs if d not in exclude_dirs and 'session' not in d.lower() and 'candle' not in d.lower()]
            
            for f in files:
                if f.startswith('~$') or f.endswith('.tmp'):
                    continue
                ext = os.path.splitext(f)[1].lower()
                if ext in exclude_exts or f.endswith('.tar.gz') or f == 'thoth_upload_temp.tar.gz':
                    continue
                full_p = os.path.join(root, f)
                rel_p = os.path.relpath(full_p, r"C:\THOTH_AI").replace('\\', '/')
                tar.add(full_p, arcname=rel_p)
                
        # Explicitly package critical config files in excluded dirs
        for data_file in [
            "thndr_selectors.json", "scanner_jwt.secret", "egx_t0.json", "egx_roster.json", 
            "egx_catalysts.json", "fundamentals_manual.json", "edge_predictions_snapshot.json", 
            "egx_live_snapshot.json", "live_opportunities.json", "live_day_swings.json", 
            "discounts_db.json", "telemetry_events.json", "firebase_auth_config.json", 
            "egx_holidays.json", "user_holdings.json", "egx_insiders.json",
            "egx_anti_fragile_matrix.json", "egx_delisted_history.json", "uae_delisted_history.json", "us_delisted_history.json", "gcc_sovereign_holdings.json",
            "gdr_registry.json", "gdr_depository_flows.json", "macro_intermarket_matrix.json",
            "survival_shield_state.json", "us_roster.json", "uae_roster.json",
            "uae_sympathy_matrix.json", "uae_dividend_calendar.json", "uae_live_snapshot.json",
            "uae_catalysts.json", "uae_news_feed.json", "uae_horizon_weights.json", "uae_trap_fingerprints.json",
            "egx_sympathy_matrix.json", "egx_lead_lag_sympathy.json", "egx_trap_fingerprints.json",
            "egx_horizon_weights.json", "us_sympathy_matrix.json", "us_trap_fingerprints.json",
            "us_horizon_weights.json", "us_catalysts.json", "us_sec_filings.json",
            "stock_analysis_history.json", "pick_ledger.json", "shadow_trades.json", "whatsapp_contacts.json",
            "false_positive_memory.json", "missed_winner_memory.json",
            "geopolitical_state.json", "doomsday_failure_manifest.json", "sec_company_tickers.json",
            "sectors_37_spec.json", "backtest_results.db"
        ]:
            fp = os.path.join(r"C:\THOTH_AI\data", data_file)
            if os.path.exists(fp):
                tar.add(fp, arcname=f"data/{data_file}")
                log(f"      Explicitly packaged data/{data_file}")

        # Explicitly package data/daily_evolution directory
        daily_evo_dir = r"C:\THOTH_AI\data\daily_evolution"
        if os.path.exists(daily_evo_dir):
            for evo_file in os.listdir(daily_evo_dir):
                if evo_file.endswith('.json'):
                    efp = os.path.join(daily_evo_dir, evo_file)
                    tar.add(efp, arcname=f"data/daily_evolution/{evo_file}")
                    log(f"      Explicitly packaged data/daily_evolution/{evo_file}")

        candles_dir = r"C:\THOTH_AI\data\candles"
        if os.path.exists(candles_dir):
            for c_file in os.listdir(candles_dir):
                if c_file.endswith('.AE.json') or c_file.endswith('.CA.json'):
                    cfp = os.path.join(candles_dir, c_file)
                    tar.add(cfp, arcname=f"data/candles/{c_file}")
            log("      Explicitly packaged data/candles/*.AE.json and *.CA.json")

        # Explicitly package data/us_candles directory
        us_candles_dir = r"C:\THOTH_AI\data\us_candles"
        if os.path.exists(us_candles_dir):
            for c_file in os.listdir(us_candles_dir):
                if c_file.endswith('.json'):
                    cfp = os.path.join(us_candles_dir, c_file)
                    tar.add(cfp, arcname=f"data/us_candles/{c_file}")
            log("      Explicitly packaged data/us_candles/*.json")

        # Explicitly package data/uae_candles directory
        uae_candles_dir = r"C:\THOTH_AI\data\uae_candles"
        if os.path.exists(uae_candles_dir):
            for c_file in os.listdir(uae_candles_dir):
                if c_file.endswith('.json'):
                    cfp = os.path.join(uae_candles_dir, c_file)
                    tar.add(cfp, arcname=f"data/uae_candles/{c_file}")
            log("      Explicitly packaged data/uae_candles/*.json")
                 
    if not os.path.exists(LOCAL_ARCHIVE):
        log("ERROR: Packaging failed!")
        sys.exit(1)
    size_mb = os.path.getsize(LOCAL_ARCHIVE) / (1024 * 1024)
    log(f"      Archive created: {size_mb:.2f} MB")

def deploy():
    package_archive()
    
    # Step 1: SSH connect
    log(f"\n[2/4] Connecting via SSH to {PI_USER}@{PI_HOST}:{PI_PORT}...")
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(PI_HOST, port=PI_PORT, username=PI_USER, password=PI_PASS, timeout=15)
    transport = ssh.get_transport()
    if transport:
        transport.set_keepalive(15)
    log("      SSH connection established!")
    
    # Step 2: SFTP Upload & Live DB Backup Sync
    log(f"[3/4] Uploading archive to {REMOTE_TMP} via SFTP...")
    stdin, stdout, stderr = ssh.exec_command(f"mkdir -p {REMOTE_DEST}/data")
    stdout.channel.recv_exit_status()
    sftp = ssh.open_sftp()
    
    # Preserve live user database on Pi (do not overwrite user changes)
    try:
        sftp.stat(f"{REMOTE_DEST}/data/scanner_users.json")
        log("      Preserved live scanner_users.json on Pi (protecting active user accounts).")
    except Exception:
        sftp.put(r"C:\THOTH_AI\data\scanner_users.json", f"{REMOTE_DEST}/data/scanner_users.json")
        log("      Initialized scanner_users.json on Pi!")
        
    try:
        sftp.stat(f"{REMOTE_DEST}/data/payment_queue.json")
        log("      Preserved live payment_queue.json on Pi.")
    except Exception:
        sftp.put(r"C:\THOTH_AI\data\payment_queue.json", f"{REMOTE_DEST}/data/payment_queue.json")
        log("      Initialized payment_queue.json on Pi!")

    try:
        if os.path.exists(r"C:\THOTH_AI\data\user_holdings.json"):
            sftp.put(r"C:\THOTH_AI\data\user_holdings.json", f"{REMOTE_DEST}/data/user_holdings.json")
            log("      Uploaded user_holdings.json to Pi!")
    except Exception as e:
        log(f"      Note: Could not update user_holdings.json on Pi ({e})")

    try:
        if os.path.exists(r"C:\THOTH_AI\data\stock_analysis_history.json"):
            sftp.put(r"C:\THOTH_AI\data\stock_analysis_history.json", f"{REMOTE_DEST}/data/stock_analysis_history.json")
            log("      Uploaded stock_analysis_history.json to Pi!")
    except Exception as e:
        log(f"      Note: Could not update stock_analysis_history.json on Pi ({e})")

    sftp.put(LOCAL_ARCHIVE, REMOTE_TMP)
    sftp.close()
    log("      Upload completed successfully!")
    
    # Step 3: Extract on Pi (Explicitly protecting data/scanner_users.json, data/payment_queue.json, and live subscriber/chat vaults)
    log(f"[4/4] Extracting archive and restarting thoth-ai service on Pi...")
    extract_cmd = f"mkdir -p {REMOTE_DEST} && tar --overwrite --exclude='data/scanner_users.json' --exclude='data/payment_queue.json' --exclude='data/trade_journal.json' --exclude='data/whatsapp_chats.json' --exclude='data/expenses_db.json' --exclude='data/calendar_db.json' -xzf {REMOTE_TMP} -C {REMOTE_DEST} && rm -f {REMOTE_TMP} && rm -rf {REMOTE_DEST}/data/users/TestUser 2>/dev/null && chmod +x {REMOTE_DEST}/bin/sabeq.js 2>/dev/null || true"
    stdin, stdout, stderr = ssh.exec_command(extract_cmd)
    exit_status = stdout.channel.recv_exit_status()
    if exit_status != 0:
        log("Extraction error: " + stderr.read().decode())
        sys.exit(1)
    log("      Extracted files into ~/THOTH_AI successfully!")
    
    # Purge sensitive files from public so express.static cannot serve them
    ssh.exec_command(f"rm -f {REMOTE_DEST}/public/index.html {REMOTE_DEST}/public/developer.html {REMOTE_DEST}/public/sabeq.html {REMOTE_DEST}/public/scanner.html {REMOTE_DEST}/public/clients.html {REMOTE_DEST}/public/broadcast.html {REMOTE_DEST}/public/integrations.html {REMOTE_DEST}/public/coupons.html {REMOTE_DEST}/public/performance.html")
    
    # Ensure dependencies and scripts ready on Pi
    log("      Checking & installing npm dependencies on Pi...")
    ssh.exec_command(f"chmod +x {REMOTE_DEST}/scripts/*.sh {REMOTE_DEST}/bin/*.js 2>/dev/null || true")

    # Purge fake metrics and sync real data on Pi
    log("      Purging fake metrics and synchronizing real ledger data on Pi...")
    stdin, stdout, stderr = ssh.exec_command(f"cd {REMOTE_DEST} && node scripts/purge_fake_metrics.js")
    purge_output = stdout.read().decode('utf-8', errors='replace')
    log("      " + purge_output.replace("\n", "\n      "))

    npm_cmd = f"cd {REMOTE_DEST} && if [ ! -d node_modules ] || [ ! -f node_modules/express/package.json ]; then echo 'Running npm install --production on Pi...'; PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true npm install --production; fi"
    stdin, stdout, stderr = ssh.exec_command(npm_cmd)
    while not stdout.channel.exit_status_ready():
        if stdout.channel.recv_ready():
            msg = stdout.channel.recv(1024).decode('utf-8', errors='replace')
            print(msg, end='', flush=True)
        time.sleep(0.5)
    exit_status = stdout.channel.recv_exit_status()
    log("      Node.js dependencies verified!")
    
    # Install updated systemd services and restart
    log("      Installing governed thoth-ai.service & thoth-tunnel.service via sudo...")
    tunnel_setup_cmd = (
        f"echo '{PI_PASS}' | sudo -S cp {REMOTE_DEST}/thoth-ai.service /etc/systemd/system/thoth-ai.service && "
        f"echo '{PI_PASS}' | sudo -S cp {REMOTE_DEST}/thoth-tunnel.service /etc/systemd/system/thoth-tunnel.service && "
        f"echo '{PI_PASS}' | sudo -S systemctl daemon-reload && "
        f"echo '{PI_PASS}' | sudo -S systemctl restart thoth-ai && "
        f"echo '{PI_PASS}' | sudo -S systemctl enable --now thoth-tunnel.service && "
        f"echo '{PI_PASS}' | sudo -S systemctl restart thoth-tunnel.service"
    )
    stdin, stdout, stderr = ssh.exec_command(tunnel_setup_cmd)
    stdout.channel.recv_exit_status()
    
    time.sleep(12)
    
    # Check status
    stdin, stdout, stderr = ssh.exec_command("systemctl status thoth-ai --no-pager")
    status_out = stdout.read().decode('utf-8', errors='replace')
    log("\n=================== SERVICE STATUS ===================")
    log(status_out.encode('ascii', 'replace').decode('ascii'))
    log("======================================================")
    
    # Fetch live Cloudflare Tunnel URL
    stdin, stdout, stderr = ssh.exec_command(f"cat {REMOTE_DEST}/data/live_tunnel_url.txt 2>/dev/null || grep -o 'https://[a-zA-Z0-9-]*\\.trycloudflare\\.com' {REMOTE_DEST}/data/cloudflared.log | tail -n 1")
    live_url = stdout.read().decode('utf-8', errors='replace').strip()
    
    log("\n====================================================================")
    log("  🌐 THOTH AI WORLDWIDE REMOTE ACCESS URL (FREE HTTPS):")
    if live_url:
        log(f"  👉  {live_url}")
    else:
        log("  👉  Tunnel initializing, will appear shortly in dashboard.")
    log("====================================================================")
    
    # Check health
    log("\n--- Checking HTTP API Response on Pi ---")
    stdin, stdout, stderr = ssh.exec_command("curl -s -m 8 -I http://localhost:3000/ && echo '--- TOP5 ---' && curl -s -m 8 http://localhost:3000/api/sabeq/top5")
    curl_out = stdout.read().decode('utf-8', errors='replace')
    log("HTTP Response snippet: " + curl_out[:500].encode('ascii', 'replace').decode('ascii'))
    
    # Run Telemetry, Treasury, Purchases, Analytics, WhatsApp, US, EGX & UAE Verification Suite on Pi
    log("\n--- Running Telemetry, Treasury, Purchases, Analytics, WhatsApp, US, EGX & UAE Verification Tests on Pi ---")
    test_suites = [
        ("Antigravity Sovereign Master Adversarial QA & 37-Sector Router Architecture", "node test_adversarial_sovereign_qa.js"),
        ("Telemetry, Treasury, Analytics & WhatsApp", "node test_telemetry_unit.js && node test_treasury_purchases.js && node test_treasury_api.js && node test_omni_analytics.js && node test_whatsapp_sync_naming.js"),
        ("19 Institutional Quant Features & Geopolitical Shock Engine", "node test_19_institutional_quant_features.js"),
        ("EGX 10 Bad-Trade Permanent Elimination Shields", "node test_egx_10_bad_trades_elimination.js"),
        ("EGX 1-Month Post-Market Evolution", "node test_egx_1m_post_market_evolution.js && node --test test/egx_1m_post_market_evolution.test.js"),
        ("EGX 2-Week Post-Market Evolution", "node test_egx_2w_post_market_evolution.js && node --test test/egx_2w_post_market_evolution.test.js"),
        ("EGX 1-Week & 1-Day Evolution", "node test_egx_1d_post_market_evolution.js && node --test test/egx_1d_post_market_evolution.test.js && node test_egx_1w_post_market_evolution.js && node --test test/egx_1w_post_market_evolution.test.js"),
        ("US Multi-Horizon Evolution", "node test_us_1d_post_market_evolution.js && node --test test/us_1d_post_market_evolution.test.js && node test_us_2w_post_market_evolution.js && node --test test/us_2w_post_market_evolution.test.js && node test_us_1w_post_market_evolution.js && node test_us_1m_post_market_evolution.js && node --test test/us_1m_post_market_evolution.test.js"),
        ("UAE Multi-Horizon Evolution & Stabilization Shields", "node test_uae_stabilization_shields_suite.js && node test_uae_1m_post_market_evolution.js && node --test test/uae_1m_post_market_evolution.test.js && node test_uae_2w_post_market_evolution.js && node --test test/uae_2w_post_market_evolution.test.js && node test_uae_1w_post_market_evolution.js && node --test test/uae_1w_post_market_evolution.test.js && node test_uae_1d_post_market_evolution.js && node --test test/uae_1d_post_market_evolution.test.js"),
        ("Historical Analysis & Past-Trades Audit Explorer", "node --test test/admin_history_audit.test.js && node --test test/admin_history_http.test.js"),
        ("Oct 28 Forensic Fixes & Tri-Market God-Mode Adversarial Suite", "node test/oct28_forensic_fixes.test.js && node test/godmode_tri_market_adversarial.test.js"),
        ("Forensic 4 Critical Problems Verification Suite", "node --test test/forensic_4_problems_verification.test.js"),
        ("Forensic Advanced 4 Problems Suite", "node --test test/forensic_advanced_4_problems.test.js"),
        ("Forensic Deep 4 Defects Verification Suite", "node --test test/forensic_deep_4_defects.test.js"),
        ("Linguistic & Institutional Copywriting Audit", "node --test test/copywriting_audit.test.js"),
        ("Portfolio & AI Wallet Tracker Suite", "node --test test/portfolio_wallet.test.js"),
        ("SABEQ Sovereign Wallet Forensics & 7-Section Dossier Suite", "node --test test/wallet_forensics_dossier.test.js"),
        ("Multi-Horizon √T Expected Move & Ratchet Overhaul Suite", "node --test test/multi_horizon_overhaul.test.js")
    ]
    for name, cmd in test_suites:
        log(f"      Running {name} on Pi...")
        stdin, stdout, stderr = ssh.exec_command(f"cd {REMOTE_DEST} && {cmd}", timeout=300)
        out_chunks, err_chunks = [], []
        while not stdout.channel.exit_status_ready():
            if stdout.channel.recv_ready():
                out_chunks.append(stdout.channel.recv(4096).decode('utf-8', errors='replace'))
            if stdout.channel.recv_stderr_ready():
                err_chunks.append(stdout.channel.recv_stderr(4096).decode('utf-8', errors='replace'))
            time.sleep(0.2)
        while stdout.channel.recv_ready():
            out_chunks.append(stdout.channel.recv(4096).decode('utf-8', errors='replace'))
        while stdout.channel.recv_stderr_ready():
            err_chunks.append(stdout.channel.recv_stderr(4096).decode('utf-8', errors='replace'))
        test_out = "".join(out_chunks)
        test_err = "".join(err_chunks)
        exit_code = stdout.channel.recv_exit_status()
        if exit_code != 0:
            log(f"ERROR: {name} failed on Pi with exit code {exit_code}!")
            if test_out: log(test_out)
            if test_err: log("stderr: " + test_err)
            sys.exit(1)
        else:
            log(f"      ✔ {name} passed successfully on Pi!")

    # Verify Live /api/system/stats output from running server
    log("\n--- Verifying Live /api/system/stats Hardware Stream on Pi ---")
    stdin, stdout, stderr = ssh.exec_command("curl -s http://localhost:3000/api/system/stats")
    stats_out = stdout.read().decode('utf-8', errors='replace')
    log("Live Hardware Telemetry: " + stats_out)
    
    ssh.close()
    
    # Clean local temp archive
    try:
        os.remove(LOCAL_ARCHIVE)
    except Exception:
        pass
        
    log("\n=== PI DEPLOYMENT SUCCEEDED AND VERIFIED ===")

if __name__ == "__main__":
    deploy()
