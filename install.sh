#!/usr/bin/env bash
# Install this extension into the user's GNOME Shell extension directory.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
UUID="huawei-share@octopustank.github.io"
DEST="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"
DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1

if [ "$DRY_RUN" -eq 1 ]; then
    echo "dry-run: install $ROOT -> $DEST"
    echo "dry-run: glib-compile-schemas $DEST/schemas"
    echo "dry-run: gnome-extensions enable $UUID"
    exit 0
fi

mkdir -p "$DEST"
install -m 644 "$ROOT/metadata.json" "$DEST/metadata.json"
install -m 644 "$ROOT/extension.js" "$DEST/extension.js"
install -m 644 "$ROOT/prefs.js" "$DEST/prefs.js"
install -m 644 "$ROOT/service.js" "$DEST/service.js"
install -m 644 "$ROOT/i18n.js" "$DEST/i18n.js"
install -m 644 "$ROOT/notifier.js" "$DEST/notifier.js"
rm -rf "$DEST/schemas" "$DEST/icons"
cp -a "$ROOT/schemas" "$DEST/schemas"
cp -a "$ROOT/icons" "$DEST/icons"
glib-compile-schemas "$DEST/schemas"
gnome-extensions enable "$UUID" || true
echo "Installed $UUID"
echo "GNOME Shell 51 Wayland: log out and back in before enabling if it does not appear."
