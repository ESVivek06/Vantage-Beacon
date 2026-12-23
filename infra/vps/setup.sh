#!/usr/bin/env bash
# VPS initial setup — run once as root on 72.62.211.189
# Sets up: Node.js 20, Python 3.11, PostgreSQL 16 + pgvector, Redis, nginx, PM2, certbot
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

echo "=== [1/8] System update ==="
apt-get update -q && apt-get upgrade -yq

echo "=== [2/8] Install Node.js 20 ==="
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
node --version
npm install -g yarn pm2

echo "=== [3/8] Install Python 3.11 ==="
apt-get install -y python3.11 python3.11-venv python3-pip
python3.11 --version

echo "=== [4/8] Install PostgreSQL 16 ==="
apt-get install -y postgresql-common
/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
apt-get install -y postgresql-16 postgresql-16-pgvector

systemctl enable --now postgresql

echo "=== [5/8] Configure PostgreSQL ==="
sudo -u postgres psql <<'SQL'
  CREATE USER vb_user WITH PASSWORD 'CHANGE_ME_STRONG_PASSWORD';
  CREATE DATABASE vb_production OWNER vb_user;
  \c vb_production
  CREATE EXTENSION IF NOT EXISTS vector;
  CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
  GRANT ALL PRIVILEGES ON DATABASE vb_production TO vb_user;
SQL

echo "=== [6/8] Install Redis ==="
apt-get install -y redis-server
systemctl enable --now redis-server

echo "=== [7/8] Install nginx ==="
apt-get install -y nginx
systemctl enable nginx

echo "=== [8/8] Install certbot ==="
apt-get install -y certbot python3-certbot-nginx

echo "=== [9/9] Create app user and directory ==="
id -u vb &>/dev/null || useradd -m -s /bin/bash vb
mkdir -p /var/www/vantage-beacon
chown -R vb:vb /var/www/vantage-beacon

# Allow vb user to restart services via PM2 startup
env PATH="$PATH:/usr/bin" pm2 startup systemd -u vb --hp /home/vb

echo ""
echo "=== Setup complete ==="
echo "Next: run deploy.sh as the vb user"
