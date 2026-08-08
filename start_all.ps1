# Ensure working directory
Set-Location "C:\THOTH_AI"

# 1. Kill any stale node or python processes
Get-Process -Name node, python -ErrorAction SilentlyContinue | Stop-Process -Force

# 2. Start the Express Node.js Server in the background
Start-Process node -ArgumentList "server.js" -WorkingDirectory "C:\THOTH_AI" -WindowStyle Hidden

# 3. Start Global Keyword Listener Daemon in the background
if (Test-Path "C:\THOTH_AI\global_listener.py") {
    Start-Process python -ArgumentList "global_listener.py" -WorkingDirectory "C:\THOTH_AI" -WindowStyle Hidden
}

# 4. Start WhatsApp Daemon in the background
if (Test-Path "C:\THOTH_AI\whatsapp_daemon.py") {
    Start-Process python -ArgumentList "whatsapp_daemon.py" -WorkingDirectory "C:\THOTH_AI" -WindowStyle Hidden
}

Write-Host "THOTH_AI Command Center started successfully in the background!" -ForegroundColor Green
