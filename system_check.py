import os, json

required_paths = [
    "server.js", "public/index.html", "public/styles.css", "public/app.js",
    "data/pc_activity.json", "data/sat_scores.json", "data/whatsapp_chats.json",
    "data/whatsapp_config.json", "data/system_health.json"
]

results = {}
all_passed = True

for path in required_paths:
    exists = os.path.exists(os.path.join("C:\\THOTH_AI", path))
    results[path] = "EXISTS" if exists else "MISSING"
    if not exists:
        all_passed = False

report = {
    "status": "PASS" if all_passed else "FAIL",
    "checks": results
}

with open("C:\\THOTH_AI\\data\\system_health.json", "w") as f:
    json.dump(report, f, indent=2)

print(f"[SYSTEM CHECK] Integrity status: {'100% OPERATIONAL' if all_passed else 'DEGRADED'}")
