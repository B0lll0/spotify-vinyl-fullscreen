#!/usr/bin/env bash
set -euo pipefail

EXTENSION_NAME="vinyl-fullscreen.js"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_FILE="$SCRIPT_DIR/$EXTENSION_NAME"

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

echo "Copying $EXTENSION_NAME to $EXTENSIONS_DIR..."
cp -f "$SOURCE_FILE" "$DEST_FILE"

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
echo "Done! Open Spotify -> Fullscreen / Cinema Mode -> click the Vinyl icon in the top-right toolbar."
