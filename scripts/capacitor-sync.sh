#!/bin/bash
set -euo pipefail

# Run pnpm build
echo "Building the web app..."
pnpm build

# Check if npx cap is available
if ! npx cap --version >/dev/null 2>&1; then
  echo "Capacitor CLI not found. Please install it with:"
  echo "  npm install -D @capacitor/cli"
  exit 1
fi

# Sync with Capacitor
echo "Syncing with Capacitor..."
npx cap sync

echo "Capacitor sync completed successfully."