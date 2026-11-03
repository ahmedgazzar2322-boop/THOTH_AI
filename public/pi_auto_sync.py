#!/usr/bin/env python3
"""
pi_auto_sync.py — Raspberry Pi Autonomous Live Sync & Hot-Reload Daemon
Continuously connects to THOTH_AI Master Server on the local network.
Whenever code changes or a new version is published on PC, it automatically
downloads the latest bundle, extracts the update, and reloads the Pi service.
"""

import time
import os
import sys
import subprocess
import urllib.request
import json

MASTER_URL = os.environ.get("MASTER_HOST", "http://192.168.1.11:3000")
VERSION_ENDPOINT = f"{MASTER_URL}/api/system/version"
BUNDLE_URL = f"{MASTER_URL}/thoth_pi_bundle.tar.gz"
APP_DIR = os.path.expanduser("~/THOTH_AI")
VERSION_FILE = os.path.join(APP_DIR, ".last_synced_version")

def log(msg):
    print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] [Auto-Sync] {msg}", flush=True)

def get_remote_version():
    try:
        req = urllib.request.Request(VERSION_ENDPOINT, headers={'User-Agent': 'ThothPiAutoSync/1.0'})
        with urllib.request.urlopen(req, timeout=3) as res:
            if res.status == 200:
                data = json.loads(res.read().decode())
                return data.get("version")
    except Exception:
        pass
    return None

def get_local_version():
    try:
        if os.path.exists(VERSION_FILE):
            with open(VERSION_FILE, "r") as f:
                return f.read().strip()
    except Exception:
        pass
    return None

def set_local_version(ver):
    try:
        with open(VERSION_FILE, "w") as f:
            f.write(str(ver))
    except Exception:
        pass

def apply_update(remote_ver):
    log(f"⚡ New update detected (Version {remote_ver})! Downloading latest bundle from Master...")
    tar_path = os.path.join(APP_DIR, "auto_update.tar.gz")
    
    try:
        urllib.request.urlretrieve(BUNDLE_URL, tar_path)
        log("📦 Bundle downloaded successfully. Extracting...")
        
        # Extract over APP_DIR
        subprocess.run(["tar", "-xzf", tar_path, "-C", APP_DIR], check=True)
        if os.path.exists(tar_path):
            os.remove(tar_path)
            
        set_local_version(remote_ver)
        log("✅ Update extracted. Restarting thoth-ai systemd service...")
        
        # Restart service
        subprocess.run(["sudo", "systemctl", "restart", "thoth-ai"], check=False)
        log("🎉 Raspberry Pi is now 100% up-to-date and running the latest version!")
    except Exception as e:
        log(f"❌ Update failed: {e}")

def main():
    log(f"Starting Raspberry Pi Live Auto-Sync Daemon...")
    log(f"Monitoring Master: {MASTER_URL} (Check interval: 5 seconds)")
    
    while True:
        try:
            remote_ver = get_remote_version()
            if remote_ver:
                local_ver = get_local_version()
                if local_ver is None:
                    set_local_version(remote_ver)
                    log(f"Initial sync state registered: Version {remote_ver}")
                elif str(local_ver) != str(remote_ver):
                    log(f"Version mismatch! Local: {local_ver} vs Remote: {remote_ver}")
                    apply_update(remote_ver)
        except Exception:
            pass
        
        time.sleep(5)

if __name__ == "__main__":
    main()
