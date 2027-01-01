#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo "  Aether v3.1.0 — 1-Click Installer for macOS (After Effects)"
echo "============================================================"

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST_DIR="$HOME/Library/Application Support/Adobe/CEP/extensions/com.phonkbeat.marker"

echo "[1/3] Enabling Adobe CEP PlayerDebugMode (CSXS.10 / 11 / 12)..."
for ver in 10 11 12; do
  defaults write "com.adobe.CSXS.${ver}" PlayerDebugMode 1 || true
done

echo "[2/3] Installing Aether to: $DEST_DIR"
mkdir -p "$DEST_DIR"
rsync -a --delete \
  --exclude='.git' \
  --exclude='docs' \
  --exclude='.agents' \
  --exclude='.serena' \
  --exclude='_archive' \
  --exclude='Install-Aether.bat' \
  --exclude='install-mac.sh' \
  --exclude='README.md' \
  --exclude='README.tr.md' \
  --exclude='.gitignore' \
  --exclude='*.zip' \
  --exclude='*.mp4' \
  "$SRC_DIR/" "$DEST_DIR/"

echo "[3/3] Done!"
echo "Restart Adobe After Effects and open: Window > Extensions > Aether"
