#!/usr/bin/env bash
# Post-setup: run as vb user after root setup.sh completes
# Sets up log directory, copies nginx config, and validates env template
set -euo pipefail

DEPLOY_DIR="/var/www/vantage-beacon"
REPO_DIR="${1:-$DEPLOY_DIR}"

echo "=== Post-setup as vb user ==="

# 1. Create log directory
sudo mkdir -p /var/log/vb
sudo chown vb:vb /var/log/vb

# 2. Install nginx config
sudo cp "$REPO_DIR/infra/vps/nginx.conf" /etc/nginx/sites-available/vantage-beacon
sudo ln -sf /etc/nginx/sites-available/vantage-beacon /etc/nginx/sites-enabled/vantage-beacon
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
echo "nginx config installed and reloaded"

# 3. Create .env.production from example (operator must fill values)
if [ ! -f "$DEPLOY_DIR/.env.production" ]; then
  cp "$REPO_DIR/infra/vps/.env.production.example" "$DEPLOY_DIR/.env.production"
  chmod 600 "$DEPLOY_DIR/.env.production"
  echo ""
  echo "IMPORTANT: Edit $DEPLOY_DIR/.env.production and fill in all REPLACE_ values"
  echo "Then run: ./infra/vps/deploy.sh"
else
  echo ".env.production already exists — skipping"
fi

echo ""
echo "=== Post-setup complete ==="
echo "Steps remaining:"
echo "  1. Fill in /var/www/vantage-beacon/.env.production"
echo "  2. Run: cd /var/www/vantage-beacon && ./infra/vps/deploy.sh"
echo "  3. Issue SSL cert: certbot --nginx -d vb.com -d www.vb.com"
