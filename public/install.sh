#!/usr/bin/env bash

# Sabeq CLI Official Unix/Linux/macOS Installer
# Usage: curl -sS https://sabeq.org/install.sh | bash

set -e

echo "=== Sabeq CLI Installer ==="

if command -v npm >/dev/null 2>&1; then
    echo "Found npm. Installing sabeq globally..."
    npm install -g sabeq 2>/dev/null || sudo npm install -g sabeq
    echo "✔ Sabeq CLI installed successfully! Run 'sabeq --help'"
    exit 0
fi

if command -v node >/dev/null 2>&1; then
    echo "Node.js detected. Downloading sabeq standalone binary..."
    TARGET_DIR="${HOME}/.local/bin"
    mkdir -p "${TARGET_DIR}"
    curl -sS -L https://sabeq.org/bin/sabeq.js -o "${TARGET_DIR}/sabeq"
    chmod +x "${TARGET_DIR}/sabeq"
    echo "✔ Installed sabeq to ${TARGET_DIR}/sabeq"
    echo "Please ensure ${TARGET_DIR} is in your PATH."
    exit 0
fi

echo "Error: Node.js (v18+) is required to run Sabeq CLI."
echo "Please install Node.js from https://nodejs.org or run directly via Docker."
exit 1
