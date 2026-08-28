#!/bin/bash
# macOS post-install script — clears Gatekeeper quarantine attributes
# This prevents the "WeatherRadar is damaged and can't be opened" error
# that macOS Tahoe 26.3+ shows for ad-hoc signed Electron apps.

# Get the path to the app bundle
APP_PATH="${1:-/Applications/WeatherRadar.app}"

# Clear the quarantine attribute from the app bundle
if [ -d "$APP_PATH" ]; then
    xattr -cr "$APP_PATH" 2>/dev/null
    echo "Cleared quarantine attributes from $APP_PATH"
fi

# Also clear quarantine from any helper processes
HELPERS_DIR="$APP_PATH/Contents/Frameworks"
if [ -d "$HELPERS_DIR" ]; then
    find "$HELPERS_DIR" -name "*.app" -exec xattr -cr {} \; 2>/dev/null
    find "$HELPERS_DIR" -type f -perm +111 -exec xattr -cr {} \; 2>/dev/null
    echo "Cleared quarantine from helper processes"
fi

# Remove any code signature and re-sign ad-hoc (needed for Tahoe 26.3)
if command -v codesign &> /dev/null; then
    codesign --force --deep --sign - "$APP_PATH" 2>/dev/null
    echo "Re-signed ad-hoc: $APP_PATH"
fi

exit 0
