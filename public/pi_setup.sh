#!/usr/bin/env bash
# ==============================================================================
# THOTH_AI // RASPBERRY PI 4 MASTER SYSTEM SETUP & 128GB DRIVE (FIXED)
# ==============================================================================

set -e

MASTER_HOST="http://192.168.1.11:3000"
MOUNT_DIR="/mnt/thoth_nas"
APP_DIR="$HOME/THOTH_AI"
CURRENT_USER="$USER"

echo "===================================================================="
echo "⚡ THOTH_AI // RASPBERRY PI 4 MASTER SYSTEM SETUP (128GB STORAGE)"
echo "===================================================================="
echo "User:        $CURRENT_USER"
echo "Home:        $HOME"
echo "Host IP:     $(hostname -I | awk '{print $1}')"
echo "Master Sync: $MASTER_HOST"
echo "===================================================================="

# 1. Clean bad /etc/fstab lines if sda1 was added
echo "[1/6] Verifying storage configuration..."
sudo sed -i '/\/dev\/sda1 \/mnt\/thoth_nas/d' /etc/fstab || true

sudo mkdir -p "$MOUNT_DIR"
if ! mountpoint -q "$MOUNT_DIR"; then
    if [ -b "/dev/sda" ]; then
        sudo mount /dev/sda "$MOUNT_DIR" || true
    elif [ -b "/dev/sda1" ]; then
        sudo mount /dev/sda1 "$MOUNT_DIR" || true
    fi
fi
sudo chmod -R 777 "$MOUNT_DIR" || true

# 2. Download and extract clean codebase
echo "[2/6] Downloading & extracting clean THOTH_AI system bundle (26 MB)..."
mkdir -p "$APP_DIR"
cd "$APP_DIR"

rm -f "$APP_DIR/thoth_pi_bundle.tar.gz" "$HOME/thoth_pi_bundle.tar.gz"
wget -q --show-progress "$MASTER_HOST/thoth_pi_bundle.tar.gz" -O "$APP_DIR/thoth_pi_bundle.tar.gz"

tar -xzf "$APP_DIR/thoth_pi_bundle.tar.gz" -C "$APP_DIR"
rm -f "$APP_DIR/thoth_pi_bundle.tar.gz"
echo "[+] Codebase extracted successfully to $APP_DIR"

# 3. Link 128GB NAS Storage
echo "[3/6] Setting up 128GB NAS storage links..."
mkdir -p "$MOUNT_DIR/nas_vault" "$MOUNT_DIR/data" "$MOUNT_DIR/outputs"
mkdir -p "$APP_DIR/data"
ln -sfn "$MOUNT_DIR/nas_vault" "$APP_DIR/data/nas_vault" || true
sudo chmod -R 777 "$MOUNT_DIR" "$APP_DIR/data" || true

# 4. Install Node.js & Python Dependencies
echo "[4/6] Installing Node.js and Python packages..."
cd "$APP_DIR"
npm install --save express ws cors --no-fund --no-audit

# 5. Create Systemd Services for Master Server & Continuous Live Auto-Sync
echo "[5/6] Registering 24/7 background services (thoth-ai & thoth-sync)..."
sudo bash -c "cat <<EOF > /etc/systemd/system/thoth-ai.service
[Unit]
Description=THOTH_AI Master Autonomous Server & Dashboard
After=network.target

[Service]
Type=simple
User=$CURRENT_USER
WorkingDirectory=$APP_DIR
ExecStart=/usr/bin/node $APP_DIR/server.js
Restart=always
RestartSec=3
Environment=NODE_ENV=production
Environment=PORT=3000

[Install]
WantedBy=multi-user.target
EOF"

sudo bash -c "cat <<EOF > /etc/systemd/system/thoth-sync.service
[Unit]
Description=THOTH_AI Continuous Live Auto-Sync Daemon
After=network.target

[Service]
Type=simple
User=$CURRENT_USER
WorkingDirectory=$APP_DIR
ExecStart=/usr/bin/python3 $APP_DIR/pi_auto_sync.py
Restart=always
RestartSec=5
Environment=MASTER_HOST=$MASTER_HOST

[Install]
WantedBy=multi-user.target
EOF"

sudo systemctl daemon-reload
sudo systemctl enable thoth-ai.service thoth-sync.service
sudo systemctl restart thoth-ai.service thoth-sync.service

# 6. Verify Service
sleep 2
echo "===================================================================="
echo "🎉 THOTH_AI SERVER STATUS ON RASPBERRY PI 4:"
echo "===================================================================="
sudo systemctl status thoth-ai --no-pager

PI_IP=$(hostname -I | awk '{print $1}')
echo ""
echo "===================================================================="
echo "🚀 THOTH_AI IS NOW LIVE ON YOUR RASPBERRY PI 4!"
echo "===================================================================="
echo "⚡ Master Dashboard:    http://$PI_IP:3000"
echo "🧪 Technical Analysis:  http://$PI_IP:3000/tech-analysis"
echo "☁️  128GB NAS Storage:   http://$PI_IP:3000/nas"
echo "📈 Stocks Analytics:    http://$PI_IP:3000/analytics"
echo "👤 Users Portal:        http://$PI_IP:3000/portal"
echo "===================================================================="
