#!/usr/bin/env bash
set -euo pipefail

EXT_ID="com.phonkbeat.marker"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ ! -f "$SCRIPT_DIR/CSXS/manifest.xml" ]]; then
  echo "[ERROR] Could not find CSXS/manifest.xml next to install.sh." >&2
  exit 1
fi

OS_NAME="$(uname -s)"
SYSTEM_INSTALL=false
if [[ "${1:-}" == "--system" ]]; then
  SYSTEM_INSTALL=true
fi

if [[ "$OS_NAME" == "Darwin" ]]; then
  if [[ "$SYSTEM_INSTALL" == "true" ]]; then
    DEST_BASE="/Library/Application Support/Adobe/CEP/extensions"
  else
    DEST_BASE="$HOME/Library/Application Support/Adobe/CEP/extensions"
  fi
else
  # Linux fallback for local staging/testing
  DEST_BASE="${XDG_DATA_HOME:-$HOME/.local/share}/Adobe/CEP/extensions"
fi

DEST_DIR="$DEST_BASE/$EXT_ID"

echo "========================================================"
echo "  PhonkBeat Marker - Adobe After Effects CEP Installer"
echo "========================================================"
echo "Source: $SCRIPT_DIR"
echo "Target: $DEST_DIR"
echo

mkdir -p "$DEST_BASE"
if [[ -d "$DEST_DIR" ]]; then
  echo "Removing previous installation..."
  rm -rf "$DEST_DIR"
fi

mkdir -p "$DEST_DIR"
cp "$SCRIPT_DIR/index.html" "$DEST_DIR/index.html"
cp -R "$SCRIPT_DIR/CSXS" "$DEST_DIR/CSXS"
cp -R "$SCRIPT_DIR/css" "$DEST_DIR/css"
cp -R "$SCRIPT_DIR/js" "$DEST_DIR/js"
cp -R "$SCRIPT_DIR/jsx" "$DEST_DIR/jsx"

if [[ "$OS_NAME" == "Darwin" ]]; then
  echo "Enabling unsigned CEP extensions (PlayerDebugMode=1 for CSXS.11 & CSXS.12)..."
  defaults write com.adobe.CSXS.11 PlayerDebugMode 1
  defaults write com.adobe.CSXS.12 PlayerDebugMode 1
  killall cfprefsd 2>/dev/null || true
else
  echo "[INFO] Non-macOS POSIX environment detected; skipped macOS 'defaults write' for CSXS.11/CSXS.12."
fi

echo
echo "[SUCCESS] PhonkBeat Marker installed to: $DEST_DIR"
echo "Next steps:"
echo "  1. Restart Adobe After Effects 2024."
echo "  2. Open Window > Extensions > PhonkBeat Marker."
