#!/usr/bin/env bash
# ============================================================================
#  Update an already-running server after you replace the project files.
#  Run from inside the project folder:   bash deploy/update.sh
# ============================================================================
set -euo pipefail
echo "==> Installing any new dependencies..."
npm install
echo "==> Rebuilding the web app..."
npm run build -w client
echo "==> Restarting the server..."
pm2 restart cricket-auction --update-env
echo "✅ Updated and restarted."
