#!/usr/bin/env python3
# ==============================================================================
# THOTH_AI — Multi-PC Universal Node Agent (Windows & Linux)
# Lightweight, Zero-Dependency Telemetry, Monitoring & Remote Administration
# ==============================================================================

import os
import sys
import time
import json
import socket
import platform
import subprocess
import urllib.request
import urllib.error
import shutil
import argparse

# Parse command line arguments
parser = argparse.ArgumentParser(description="THOTH AI Universal Node Agent for Raspberry Pi & PC")
parser.add_argument("--server", default=os.environ.get("THOTH_SERVER", "http://192.168.1.11:3000"), help="THOTH_AI Master Server URL")
parser.add_argument("--pin", default=os.environ.get("THOTH_PIN", "1234"), help="Security PIN")
parser.add_argument("--node-id", default=socket.gethostname(), help="Unique Node ID")
parser.add_argument("--interval", type=float, default=3.0, help="Heartbeat interval in seconds")

args, _ = parser.parse_known_args()

SERVER_URL = args.server.rstrip('/')
NODE_ID = args.node_id
OS_NAME = platform.system()
IS_WINDOWS = OS_NAME == "Windows"
IS_LINUX = OS_NAME == "Linux"

def is_raspberry_pi():
    if not IS_LINUX:
        return False
    try:
        if os.path.exists('/proc/device-tree/model'):
            with open('/proc/device-tree/model', 'r') as f:
                return 'Raspberry Pi' in f.read()
    except Exception:
        pass
    return False

IS_RPI = is_raspberry_pi()

def get_pi_model():
    if not IS_RPI:
        return f"{OS_NAME} ({platform.machine()})"
    try:
        if os.path.exists('/proc/device-tree/model'):
            with open('/proc/device-tree/model', 'r') as f:
                return f.read().strip('\x00').strip()
    except Exception:
        pass
    return "Raspberry Pi 4"

def get_cpu_temp():
    """Retrieve SoC CPU temperature in Celsius (Raspberry Pi & Linux)."""
    if IS_RPI or IS_LINUX:
        try:
            if os.path.exists('/sys/class/thermal/thermal_zone0/temp'):
                with open('/sys/class/thermal/thermal_zone0/temp', 'r') as f:
                    return round(float(f.read().strip()) / 1000.0, 1)
            out = subprocess.check_output(['vcgencmd', 'measure_temp'], text=True, timeout=1)
            return float(out.replace('temp=', '').replace("'C", '').strip())
        except Exception:
            pass
    return None

def get_pi_throttling():
    """Check if Raspberry Pi is undervolted or thermal throttled."""
    if not IS_RPI:
        return None
    try:
        out = subprocess.check_output(['vcgencmd', 'get_throttled'], text=True, timeout=1)
        val = int(out.split('=')[1].strip(), 16)
        return {
            "raw_hex": hex(val),
            "under_voltage": bool(val & 0x1),
            "freq_capped": bool(val & 0x2),
            "throttled": bool(val & 0x4),
            "temp_limit": bool(val & 0x8)
        }
    except Exception:
        return None

def get_ip_address():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"

def get_system_vitals():
    vitals = {
        "node_id": NODE_ID,
        "hostname": socket.gethostname(),
        "os": f"{OS_NAME} {platform.release()}",
        "device_type": "Raspberry Pi" if IS_RPI else ("Windows PC" if IS_WINDOWS else "Linux Server"),
        "hardware_model": get_pi_model(),
        "arch": platform.machine(),
        "ip": get_ip_address(),
        "is_pi": IS_RPI,
        "cpu_temp_c": get_cpu_temp(),
        "pi_throttle": get_pi_throttling(),
        "uptime_seconds": 0,
        "cpu_pct": 0.0,
        "ram": {"total_gb": 0, "used_gb": 0, "free_gb": 0, "pct": 0},
        "disk": {"total_gb": 0, "used_gb": 0, "free_gb": 0, "pct": 0},
        "top_processes": [],
        "active_window": "Raspberry Pi Headless" if IS_RPI else "System Active",
        "timestamp": int(time.time() * 1000)
    }

    # Uptime
    try:
        if IS_LINUX:
            with open('/proc/uptime', 'r') as f:
                vitals["uptime_seconds"] = int(float(f.readline().split()[0]))
        elif IS_WINDOWS:
            import ctypes
            lib = ctypes.windll.kernel32
            t = lib.GetTickCount64()
            vitals["uptime_seconds"] = int(t / 1000)
    except Exception:
        pass

    # Disk usage
    try:
        disk_path = "C:\\" if IS_WINDOWS else "/"
        total, used, free = shutil.disk_usage(disk_path)
        vitals["disk"] = {
            "total_gb": round(total / (1024**3), 2),
            "used_gb": round(used / (1024**3), 2),
            "free_gb": round(free / (1024**3), 2),
            "pct": round((used / total) * 100, 1) if total > 0 else 0
        }
    except Exception:
        pass

    # Try psutil if available
    psutil_available = False
    try:
        import psutil
        vitals["cpu_pct"] = round(psutil.cpu_percent(interval=0.05), 1)
        mem = psutil.virtual_memory()
        vitals["ram"] = {
            "total_gb": round(mem.total / (1024**3), 2),
            "used_gb": round(mem.used / (1024**3), 2),
            "free_gb": round(mem.available / (1024**3), 2),
            "pct": round(mem.percent, 1)
        }
        procs = []
        for p in sorted(psutil.process_iter(['pid', 'name', 'cpu_percent', 'memory_percent']),
                        key=lambda x: (x.info.get('cpu_percent') or 0), reverse=True)[:8]:
            try:
                procs.append({
                    "pid": p.info['pid'],
                    "name": p.info['name'],
                    "cpu_pct": round(p.info['cpu_percent'] or 0, 1),
                    "ram_pct": round(p.info['memory_percent'] or 0, 1)
                })
            except Exception:
                pass
        vitals["top_processes"] = procs
        psutil_available = True
    except ImportError:
        pass

    # Native fallback for RAM & CPU without psutil
    if not psutil_available:
        if IS_WINDOWS:
            try:
                mem_raw = subprocess.check_output("wmic OS get FreePhysicalMemory,TotalVisibleMemorySize /Value", shell=True, text=True)
                total_kb = free_kb = 0
                for line in mem_raw.splitlines():
                    if "TotalVisibleMemorySize=" in line:
                        total_kb = float(line.split("=")[1])
                    elif "FreePhysicalMemory=" in line:
                        free_kb = float(line.split("=")[1])
                if total_kb > 0:
                    used_kb = total_kb - free_kb
                    vitals["ram"] = {
                        "total_gb": round(total_kb / (1024**2), 2),
                        "used_gb": round(used_kb / (1024**2), 2),
                        "free_gb": round(free_kb / (1024**2), 2),
                        "pct": round((used_kb / total_kb) * 100, 1)
                    }
                task_raw = subprocess.check_output("tasklist /FO CSV /NH", shell=True, text=True)
                procs = []
                for line in task_raw.splitlines()[:8]:
                    parts = [p.strip('"') for p in line.split('","')]
                    if len(parts) >= 5:
                        procs.append({"name": parts[0], "pid": int(parts[1]) if parts[1].isdigit() else 0, "mem": parts[4]})
                vitals["top_processes"] = procs
            except Exception:
                pass
        elif IS_LINUX:
            try:
                with open('/proc/meminfo', 'r') as f:
                    meminfo = {}
                    for line in f:
                        parts = line.split(':')
                        if len(parts) == 2:
                            meminfo[parts[0].strip()] = int(parts[1].split()[0])
                    total_kb = meminfo.get('MemTotal', 0)
                    avail_kb = meminfo.get('MemAvailable', meminfo.get('MemFree', 0))
                    used_kb = total_kb - avail_kb
                    if total_kb > 0:
                        vitals["ram"] = {
                            "total_gb": round(total_kb / (1024**2), 2),
                            "used_gb": round(used_kb / (1024**2), 2),
                            "free_gb": round(avail_kb / (1024**2), 2),
                            "pct": round((used_kb / total_kb) * 100, 1)
                        }
            except Exception:
                pass

            try:
                ps_out = subprocess.check_output(["ps", "-eo", "pid,comm,%cpu,%mem", "--sort=-%cpu"], text=True)
                lines = ps_out.strip().split('\n')[1:9]
                procs = []
                for line in lines:
                    parts = line.strip().split(None, 3)
                    if len(parts) >= 4:
                        procs.append({
                            "pid": int(parts[0]) if parts[0].isdigit() else 0,
                            "name": parts[1],
                            "cpu_pct": float(parts[2]) if parts[2].replace('.', '', 1).isdigit() else 0.0,
                            "ram_pct": float(parts[3]) if parts[3].replace('.', '', 1).isdigit() else 0.0
                        })
                vitals["top_processes"] = procs
            except Exception:
                pass

    return vitals

def post_report(vitals):
    url = f"{SERVER_URL}/api/fleet/report"
    data = json.dumps(vitals).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=5) as res:
            resp_body = res.read().decode('utf-8')
            return json.loads(resp_body)
    except Exception as e:
        return {"ok": False, "error": str(e)}

def execute_command(cmd_obj):
    cmd_id = cmd_obj.get("id")
    command = cmd_obj.get("command")
    if not command:
        return

    print(f"[*] Executing remote command [{cmd_id}]: {command}")
    try:
        res = subprocess.run(command, shell=True, capture_output=True, text=True, timeout=45)
        output = res.stdout + ("\n[STDERR]\n" + res.stderr if res.stderr else "")
        status = "success" if res.returncode == 0 else "failed"
    except subprocess.TimeoutExpired:
        output = "Command timed out after 45 seconds"
        status = "timeout"
    except Exception as e:
        output = str(e)
        status = "error"

    url = f"{SERVER_URL}/api/fleet/command-result"
    payload = json.dumps({
        "node_id": NODE_ID,
        "command_id": cmd_id,
        "status": status,
        "output": output,
        "timestamp": int(time.time() * 1000)
    }).encode('utf-8')
    req = urllib.request.Request(url, data=payload, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=5):
            pass
    except Exception:
        pass

def main():
    print("=" * 68)
    print(f"  THOTH AI — UNIVERSAL NODE & RASPBERRY PI 4 AGENT [{NODE_ID}]")
    print(f"  Target Master Server: {SERVER_URL}")
    print(f"  Device:               {get_pi_model()}")
    print(f"  Platform:             {OS_NAME} ({platform.machine()})")
    print("=" * 68)

    while True:
        try:
            vitals = get_system_vitals()
            res = post_report(vitals)
            if res.get("ok"):
                pending_cmds = res.get("pending_commands", [])
                for cmd in pending_cmds:
                    execute_command(cmd)
        except Exception:
            pass
        time.sleep(args.interval)

if __name__ == "__main__":
    main()
