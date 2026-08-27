#!/bin/bash
#
# Post-build script for macOS — removes quarantine and registers app with Gatekeeper
# Run after `npm run dist:mac` on the Mac
#
# Usage: bash scripts/mac-post-install.sh
#

APP_NAME="WeatherRadar Tracker"
APP_PATH="dist-app/mac-arm64/${APP_NAME}.app"

# Also check x64 path
if [ ! -d "$APP_PATH" ]; then
    APP_PATH="dist-app/mac-x64/${APP_NAME}.app"
fi

if [ ! -d "$APP_PATH" ]; then
    # Try to find it
    APP_PATH=$(find dist-app -name "*.app" -type d 2>/dev/null | head -1)
fi

if [ -z "$APP_PATH" ] || [ ! -d "$APP_PATH" ]; then
    echo "ERROR: Could not find ${APP_NAME}.app in dist-app/"
    echo "Make sure you've run 'npm run dist:mac' first."
    exit 1
fi

echo "Found app at: $APP_PATH"

# Step 1: Remove quarantine attributes from all files
echo "Removing quarantine attributes..."
sudo xattr -cr "$APP_PATH"
xattr -cr "$APP_PATH" 2>/dev/null

# Step 2: Ad-hoc sign the app (if not already signed)
echo "Ad-hoc signing..."
codesign --force --deep --sign - "$APP_PATH" 2>/dev/null

# Step 3: Verify signature
echo "Verifying signature..."
codesign --verify --deep --strict "$APP_PATH" 2>&1

# Step 4: Add to Gatekeeper allowed list
echo "Registering with Gatekeeper..."
sudo spctl --add "$APP_PATH" 2>/dev/null
spctl --add "$APP_PATH" 2>/dev/null

# Step 5: If DMG exists, clean it too
DMG_PATH=$(find dist-app -name "*.dmg" -type f 2>/dev/null | head -1)
if [ -n "$DMG_PATH" ]; then
    echo "Cleaning DMG: $DMG_PATH"
    xattr -cr "$DMG_PATH" 2>/dev/null
fi

echo ""
echo "Done! You can now launch:"
echo "  open \"$APP_PATH\""
echo ""
echo "If Gatekeeper still blocks it, run:"
echo "  sudo spctl --master-disable"
echo "  open \"$APP_PATH\""
echo "  sudo spctl --master-enable"
echo ""
echo "Or for a permanent per-app bypass:"
echo "  sudo xattr -rd com.apple.quarantine \"$APP_PATH\""
