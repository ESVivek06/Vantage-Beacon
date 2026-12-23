#!/usr/bin/env bash
# VPS deploy script — run as vb user on 72.62.211.189
# Usage: ./deploy.sh [branch]   (default: main)
set -euo pipefail

REPO="https://github.com/ESVivek06/Vantage-Beacon.git"
DEPLOY_DIR="/var/www/vantage-beacon"
BRANCH="${1:-main}"
ENV_FILE="$DEPLOY_DIR/.env.production"

echo "=== Deploying branch: $BRANCH ==="

# 1. Clone or pull repo
if [ -d "$DEPLOY_DIR/.git" ]; then
  echo "[1/6] Pulling latest..."
  git -C "$DEPLOY_DIR" fetch origin
  git -C "$DEPLOY_DIR" checkout "$BRANCH"
  git -C "$DEPLOY_DIR" pull origin "$BRANCH"
else
  echo "[1/6] Cloning repo..."
  git clone --branch "$BRANCH" "$REPO" "$DEPLOY_DIR"
fi

# 2. Verify .env.production exists
if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: $ENV_FILE not found. Copy .env.production.example and fill values."
  exit 1
fi

cd "$DEPLOY_DIR"

# Symlink env files so each app picks up production vars
ln -sf "$ENV_FILE" apps/web/.env.production.local
ln -sf "$ENV_FILE" apps/api/.env
ln -sf "$ENV_FILE" packages/database/.env
ln -sf "$ENV_FILE" apps/ml/.env

echo "[2/6] Installing dependencies..."
yarn install --frozen-lockfile --production=false

echo "[3/6] Running Prisma migrations..."
yarn db:migrate:deploy

echo "[4/6] Generating Prisma client..."
yarn db:generate

echo "[5/6] Building packages then apps..."
yarn workspace @vb/database build
yarn workspace @vb/shared build
yarn workspace @vb/api build
yarn workspace @vb/web build

echo "[5b/6] Setting up Python ML service..."
ML_DIR="$DEPLOY_DIR/apps/ml"
ML_VENV="$ML_DIR/.venv"
if [ ! -d "$ML_VENV" ]; then
  python3.11 -m venv "$ML_VENV"
fi
"$ML_VENV/bin/pip" install --upgrade pip --quiet
"$ML_VENV/bin/pip" install -r "$ML_DIR/requirements.txt" --quiet

echo "[5c/6] Copying Next.js standalone static assets..."
# Standalone build requires static assets to be copied into place
cp -r apps/web/public apps/web/.next/standalone/apps/web/
cp -r apps/web/.next/static apps/web/.next/standalone/apps/web/.next/

echo "[6/6] Starting / reloading PM2 processes..."
pm2 startOrReload infra/vps/ecosystem.config.js --update-env
pm2 save

echo ""
echo "=== Deploy complete ==="
pm2 list
