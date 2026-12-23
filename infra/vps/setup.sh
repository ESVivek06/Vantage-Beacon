#!/usr/bin/env bash
# VPS initial setup — run once as root on 72.62.211.189
# Sets up: Node.js 20, Python 3.11, PostgreSQL 16 + pgvector, Redis, nginx, PM2, certbot
#
# Usage: DB_PASSWORD=<your-password> bash setup.sh
#   The DB_PASSWORD you set here MUST match the password in .env.production's DATABASE_URL.
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

# DB password — override via env var before running.
# Must match DATABASE_URL in /var/www/vantage-beacon/.env.production
DB_PASSWORD="${DB_PASSWORD:-}"
if [ -z "$DB_PASSWORD" ]; then
  # Generate a secure random password if not provided
  DB_PASSWORD="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 32)"
  echo ""
  echo "⚠️  No DB_PASSWORD set. Generated: $DB_PASSWORD"
  echo "   Copy this into .env.production DATABASE_URL before running deploy.sh!"
  echo ""
fi

echo "=== [1/9] System update ==="
apt-get update -q && apt-get upgrade -yq

echo "=== [2/9] Install Node.js 20 ==="
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
node --version
npm install -g yarn pm2

echo "=== [3/9] Install Python 3.11 ==="
apt-get install -y python3.11 python3.11-venv python3-pip
python3.11 --version

echo "=== [4/9] Install PostgreSQL 16 ==="
apt-get install -y postgresql-common
/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
apt-get install -y postgresql-16 postgresql-16-pgvector

systemctl enable --now postgresql

echo "=== [5/9] Configure PostgreSQL ==="
sudo -u postgres psql <<SQL
  DO \$\$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'vb_user') THEN
      CREATE USER vb_user WITH PASSWORD '$DB_PASSWORD';
    ELSE
      ALTER USER vb_user WITH PASSWORD '$DB_PASSWORD';
    END IF;
  END \$\$;
  CREATE DATABASE vb_production OWNER vb_user;
  \c vb_production
  CREATE EXTENSION IF NOT EXISTS vector;
  CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
  GRANT ALL PRIVILEGES ON DATABASE vb_production TO vb_user;
SQL

echo "=== [6/9] Install Redis ==="
apt-get install -y redis-server
systemctl enable --now redis-server

echo "=== [7/9] Install nginx ==="
apt-get install -y nginx
systemctl enable nginx

echo "=== [8/9] Install certbot ==="
apt-get install -y certbot python3-certbot-nginx

echo "=== [9/9] Create app user and directory ==="
id -u vb &>/dev/null || useradd -m -s /bin/bash vb
mkdir -p /var/www/vantage-beacon
chown -R vb:vb /var/www/vantage-beacon

# Allow vb user to restart services via PM2 startup
env PATH="$PATH:/usr/bin" pm2 startup systemd -u vb --hp /home/vb

echo ""
echo "=== Setup complete ==="
echo "DB user 'vb_user' created with the password passed via DB_PASSWORD."
echo "Make sure your .env.production DATABASE_URL uses the same password."
echo "Next steps:"
echo "  1. As the vb user: copy infra/vps/.env.production.example → /var/www/vantage-beacon/.env.production"
echo "  2. Fill in all REPLACE_ values (including DATABASE_URL with the same DB_PASSWORD)"
echo "  3. Run: su -c 'cd /var/www/vantage-beacon && bash infra/vps/deploy.sh' vb"
