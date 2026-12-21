#!/usr/bin/env bash
set -euo pipefail

EXTENSION_NAME="vinyl-fullscreen.js"
RAW_URL="https://raw.githubusercontent.com/B0lll0/spotify-vinyl-fullscreen/main/$EXTENSION_NAME"
SCRIPT_PATH="${BASH_SOURCE[0]:-}"
SOURCE_FILE=""
if [ -n "$SCRIPT_PATH" ] && [ -f "$SCRIPT_PATH" ]; then
  SCRIPT_DIR="$(cd "$(dirname "$SCRIPT_PATH")" && pwd)"
  if [ -f "$SCRIPT_DIR/$EXTENSION_NAME" ]; then
    SOURCE_FILE="$SCRIPT_DIR/$EXTENSION_NAME"
  fi
fi

if ! command -v spicetify >/dev/null 2>&1; then
  echo "Spicetify CLI not found. Installing Spicetify..."
  curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh
  export PATH="$HOME/.spicetify:$PATH"
fi

CONFIG_PATH="$(spicetify -c)"
if [ ! -f "$CONFIG_PATH" ]; then
  spicetify >/dev/null || true
  CONFIG_PATH="$(spicetify -c)"
fi

CONFIG_DIR="$(dirname "$CONFIG_PATH")"
EXTENSIONS_DIR="$CONFIG_DIR/Extensions"
mkdir -p "$EXTENSIONS_DIR"
DEST_FILE="$EXTENSIONS_DIR/$EXTENSION_NAME"

if [ "${1:-}" = "--uninstall" ]; then
  echo "Removing Vinyl Fullscreen extension..."
  spicetify config extensions "${EXTENSION_NAME}-"
  rm -f "$DEST_FILE"
  spicetify apply
  echo "Uninstalled Vinyl Fullscreen."
  exit 0
fi

if [ -n "$SOURCE_FILE" ]; then
  echo "Copying $EXTENSION_NAME to $EXTENSIONS_DIR..."
  cp -f "$SOURCE_FILE" "$DEST_FILE"
else
  echo "Downloading $EXTENSION_NAME from GitHub..."
  curl -fsSL "$RAW_URL" -o "$DEST_FILE"
fi

echo "Enabling extension in Spicetify config..."
spicetify config extensions "$EXTENSION_NAME"

BACKUP_DIR="$CONFIG_DIR/Backup"
if [ ! -d "$BACKUP_DIR" ] || [ -z "$(ls -A "$BACKUP_DIR" 2>/dev/null)" ]; then
  echo "Backing up Spotify and applying Vinyl Fullscreen..."
  spicetify backup apply
else
  echo "Applying Vinyl Fullscreen to Spotify..."
  spicetify apply
fi

echo ""
echo "Done! Open Spotify -> Fullscreen / Cinema Mode -> click the Vinyl icon in the top-right toolbar (or press Alt+V)."
