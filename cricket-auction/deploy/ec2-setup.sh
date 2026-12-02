#!/usr/bin/env bash
# ============================================================================
#  One-shot setup for a fresh Ubuntu EC2 instance.
#  Run this from inside the project folder:   bash deploy/ec2-setup.sh
#  It installs Node, builds the app, and runs it on port 80 under pm2
#  (which also restarts it automatically if the server reboots).
# ============================================================================
set -euo pipefail

echo "==> (1/6) Installing Node.js 20 LTS..."
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

echo "==> (2/6) Letting Node listen on port 80..."
sudo setcap 'cap_net_bind_service=+ep' "$(readlink -f "$(command -v node)")"

echo "==> (3/6) Installing dependencies (takes a minute)..."
npm install

echo "==> (4/6) Building the web app..."
npm run build -w client

echo "==> (5/6) Installing pm2 process manager..."
sudo npm install -g pm2

echo "==> (6/6) Starting the server on port 80..."
# A random secret for signing logins, kept across restarts by 'pm2 save'.
export JWT_SECRET="$(openssl rand -hex 32)"
export PORT=80
pm2 delete cricket-auction >/dev/null 2>&1 || true
pm2 start server/src/index.js --name cricket-auction --update-env
pm2 save
# Make pm2 (and the app) come back automatically after a reboot.
sudo env PATH="$PATH" pm2 startup systemd -u "$USER" --hp "$HOME" | tail -n 1 | sudo bash || true
pm2 save

IP="$(curl -s -m 5 http://169.254.169.254/latest/meta-data/public-ipv4 || true)"
echo ""
echo "============================================================"
echo "  Done! Your demo is live."
if [ -n "$IP" ]; then
  echo "  Open and share:   http://$IP/"
else
  echo "  Open and share:   http://<your-instance-public-ip>/"
fi
echo "============================================================"
echo "  Useful later:"
echo "    pm2 logs cricket-auction     # see server output"
echo "    pm2 restart cricket-auction  # restart it"
echo "    pm2 stop cricket-auction     # stop it"
