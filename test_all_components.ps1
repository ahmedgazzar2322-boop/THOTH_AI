# ==============================================================================
# YOUSSEF COMMAND CENTER - 100% FULL-SYSTEM POWERSHELL DIAGNOSTIC SUITE
# ==============================================================================

Write-Host "================================================================================" -ForegroundColor Cyan
Write-Host "                STARTING FULL SYSTEM INTEGRITY VERIFICATION                    " -ForegroundColor Cyan
Write-Host "================================================================================" -ForegroundColor Cyan

$passed = 0
$failed = 0

function Test-Check {
    param(
        [string]$Name,
        [scriptblock]$Test
    )
    Write-Host -NoNewline "[TESTING] $Name ... "
    try {
        $result = & $Test
        if ($result -eq $true) {
            Write-Host "PASSED" -ForegroundColor Green
            $script:passed++
        } else {
            Write-Host "FAILED" -ForegroundColor Red
            $script:failed++
        }
    } catch {
        Write-Host "FAILED ($($_.Exception.Message))" -ForegroundColor Red
        $script:failed++
    }
}

# --- 1. DIRECTORY STRUCTURE ---
Write-Host "`n--- 1. DIRECTORY STRUCTURE ---" -ForegroundColor Yellow
$directories = @(
    "C:\THOTH_AI", "C:\THOTH_AI\public", "C:\THOTH_AI\data", "C:\THOTH_AI\outputs",
    "C:\THOTH_AI\.claudecode", "C:\THOTH_AI\.claude\skills\superpowers",
    "C:\THOTH_AI\.claude\skills\task-observer", "C:\THOTH_AI\.config\superpowers\plans",
    "C:\THOTH_AI\skill-observations", "C:\THOTH_AI\data\whatsapp_session"
)
foreach ($dir in $directories) { Test-Check "Directory: $dir" { Test-Path -Path $dir } }

# --- 2. CORE FILES ---
Write-Host "`n--- 2. CORE SCRIPTS & FRONTEND FILES ---" -ForegroundColor Yellow
$files = @(
    "C:\THOTH_AI\server.js", "C:\THOTH_AI\stock_tracker.py", "C:\THOTH_AI\claude_bridge.py",
    "C:\THOTH_AI\global_listener.py", "C:\THOTH_AI\whatsapp_daemon.py", "C:\THOTH_AI\pc_tracker.py",
    "C:\THOTH_AI\sat_ocr.py", "C:\THOTH_AI\rumble_inbox_scraper.py", "C:\THOTH_AI\pptx_generator.py",
    "C:\THOTH_AI\voice_assistant.py", "C:\THOTH_AI\system_check.py", "C:\THOTH_AI\public\index.html",
    "C:\THOTH_AI\public\styles.css", "C:\THOTH_AI\public\app.js"
)
foreach ($file in $files) { Test-Check "File: $file" { Test-Path -Path $file } }

# --- 3. DATA VAULTS ---
Write-Host "`n--- 3. DATA VAULT JSON INTEGRITY ---" -ForegroundColor Yellow
$jsonFiles = @(
    "C:\THOTH_AI\data\pc_activity.json", "C:\THOTH_AI\data\sat_scores.json", "C:\THOTH_AI\data\call_history.json",
    "C:\THOTH_AI\data\calendar_db.json", "C:\THOTH_AI\data\trade_journal.json", "C:\THOTH_AI\data\rumble_inbox.json",
    "C:\THOTH_AI\data\whatsapp_chats.json", "C:\THOTH_AI\data\whatsapp_config.json", "C:\THOTH_AI\data\documents_db.json",
    "C:\THOTH_AI\data\loyalty_db.json", "C:\THOTH_AI\data\expenses_db.json", "C:\THOTH_AI\data\chat_history.json",
    "C:\THOTH_AI\data\system_health.json", "C:\THOTH_AI\data\memory_graph.json"
)
foreach ($jsonPath in $jsonFiles) {
    Test-Check "JSON Vault Valid: $(Split-Path $jsonPath -Leaf)" {
        if (-not (Test-Path $jsonPath)) { return $false }
        try { $null = Get-Content $jsonPath -Raw -Encoding UTF8 | ConvertFrom-Json; return $true } catch { return $false }
    }
}

# --- 4. PYTHON MODULES ---
Write-Host "`n--- 4. PYTHON DEPENDENCIES ---" -ForegroundColor Yellow
$pythonModules = @("requests", "bs4", "json", "os", "sys")
foreach ($mod in $pythonModules) {
    Test-Check "Python Module: $mod" { (python -c "import $mod; print('OK')" 2>&1) -like "*OK*" }
}

# --- 5. STOCK TRACKER ---
Write-Host "`n--- 5. STOCK TRACKER EXECUTION ---" -ForegroundColor Yellow
Test-Check "Stock Tracker Buy Execution (Manual Price)" {
    $out = python C:\THOTH_AI\stock_tracker.py buy TEST_STOCK 10 100.0 2>&1
    return ($out -match "BOUGHT")
}
Test-Check "Stock Tracker Sell Execution (Realized P&L)" {
    $out = python C:\THOTH_AI\stock_tracker.py sell TEST_STOCK 10 110.0 2>&1
    return ($out -match "SOLD|PROFIT|LOSS")
}

# --- 6. NODE & PORT CHECKS (ROBUST CONNECTION) ---
Write-Host "`n--- 6. NODE.JS & NETWORK PORT CHECKS ---" -ForegroundColor Yellow
Test-Check "Node.js Installation" { (node -v 2>&1) -like "v*" }

Test-Check "Express Server HTTP Endpoint (port 3000 active)" {
    $urls = @("http://127.0.0.1:3000/api/status", "http://localhost:3000/api/status")
    foreach ($url in $urls) {
        try {
            $res = Invoke-RestMethod -Uri $url -TimeoutSec 2 -ErrorAction Stop
            if ($res.status -eq "ONLINE") { return $true }
        } catch {}
    }
    
    # Fallback TCP Port 3000 Check
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $tcp.Connect("127.0.0.1", 3000)
        $connected = $tcp.Connected
        $tcp.Close()
        if ($connected) { return $true }
    } catch {}

    return $false
}

Write-Host "`n================================================================================" -ForegroundColor Cyan
Write-Host "Total Tests: $($passed + $failed) | Passed: $passed | Failed: $failed" -ForegroundColor Cyan
if ($failed -eq 0) {
    Write-Host "[RESULT] ALL SYSTEMS ARE 100% OPERATIONAL AND READY!" -ForegroundColor Green
}
