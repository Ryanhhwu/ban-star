#!/usr/bin/env bash
set -euo pipefail

# One-shot setup script for Oracle Cloud Ubuntu VM:
# - Installs Python venv & dependencies
# - Installs & starts systemd service for My Brawler API proxy (port 8000)
# - Registers daily 04:00 (UTC+8) cron job for data & version updates
# - Installs cloudflared for free HTTPS tunnel

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

sudo apt-get update -y
sudo apt-get install -y python3-venv python3-pip git curl

if [[ ! -d "venv" ]]; then
  python3 -m venv venv
fi
./venv/bin/pip install --upgrade pip
./venv/bin/pip install -r requirements.txt

if [[ ! -f ".env" ]]; then
  cp .env.example .env
  echo "WARNING: Please edit $PROJECT_DIR/.env and set BRAWL_STARS_API_TOKEN!"
fi

chmod +x scripts/daily_update.sh

# Setup systemd service for My Brawler API proxy
sudo cp scripts/banstar-api.service /etc/systemd/system/banstar-api.service
sudo sed -i "s|/home/ubuntu/ban-star|$PROJECT_DIR|g" /etc/systemd/system/banstar-api.service
sudo systemctl daemon-reload
sudo systemctl enable banstar-api
sudo systemctl restart banstar-api

# Register daily cron job (20:00 UTC = 04:00 UTC+8)
CRON_CMD="0 20 * * * $PROJECT_DIR/scripts/daily_update.sh >> $PROJECT_DIR/daily.log 2>&1"
(crontab -l 2>/dev/null | grep -v "daily_update.sh"; echo "$CRON_CMD") | crontab -

# Install cloudflared if missing
if ! command -v cloudflared >/dev/null 2>&1; then
  ARCH=$(dpkg --print-architecture)
  curl -L "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}.deb" -o /tmp/cloudflared.deb
  sudo dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
fi

echo "Setup complete! To expose My Brawler API over free HTTPS, run:"
echo "  cloudflared tunnel --url http://localhost:8000"
