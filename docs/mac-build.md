# Building WeatherRadar Tracker for macOS

## Prerequisites

- **macOS 13+** (Ventura or later; tested on Tahoe 26.3)
- **Node.js 18+** — install via [nodejs.org](https://nodejs.org) or Homebrew:
  ```bash
  brew install node
  ```
- **Xcode Command Line Tools** (for native module compilation and codesign):
  ```bash
  xcode-select --install
  ```

## Development Mode

Run the app in development with hot reload:

```bash
npm install
npm run dev
```

This starts the Vite dev server and launches Electron pointing to `localhost:5173`.

## Production Build (DMG Installer)

### 1. Build the app

```bash
npm install
npm run dist:mac
```

This will:
- Build the React renderer (`vite build`)
- Compile Electron TypeScript (`tsc -p electron/tsconfig.json`)
- Package into a `.dmg` with **ad-hoc signing** and **hardened runtime** enabled
- Apply entitlements from `build/entitlements.mac.plist`

The output will be in `dist-app/`:
- `WeatherRadar Tracker-<version>.dmg` — drag-and-drop installer
- `mac-arm64/` or `mac-x64/` — unpacked `.app` bundle

### 2. Post-build Gatekeeper fix (REQUIRED for Tahoe 26.3)

macOS Tahoe has significantly tightened Gatekeeper. Even ad-hoc signed apps get blocked. Run the post-build script:

```bash
bash scripts/mac-post-install.sh
```

This will:
- Remove quarantine attributes (`xattr -cr`)
- Ad-hoc sign the `.app` bundle
- Register with Gatekeeper (`spctl --add`)

### 3. Architecture notes

electron-builder will produce builds for the host architecture:
- On **Apple Silicon** (M1/M2/M3/M4) → `arm64` build
- On **Intel** Macs → `x64` build

To build a **Universal** binary (both architectures):

```bash
npm run build && electron-builder --mac --universal
```

## Running on macOS Tahoe 26.3 — Gatekeeper Bypass

Tahoe 26.3 blocks unsigned/ad-hoc apps more aggressively than previous macOS versions. The right-click → Open trick often **does not work** anymore.

### Method 1: Post-build script (recommended)

```bash
bash scripts/mac-post-install.sh
open "dist-app/mac-arm64/WeatherRadar Tracker.app"
```

### Method 2: Manual quarantine removal

If the app is already in Applications:

```bash
sudo xattr -rd com.apple.quarantine "/Applications/WeatherRadar Tracker.app"
codesign --force --deep --sign - "/Applications/WeatherRadar Tracker.app"
open "/Applications/WeatherRadar Tracker.app"
```

### Method 3: Disable Gatekeeper temporarily

```bash
sudo spctl --master-disable
# Open the app
open "/Applications/WeatherRadar Tracker.app"
# Re-enable Gatekeeper after
sudo spctl --master-enable
```

To check Gatekeeper status:
```bash
spctl --status
```

### Method 4: System Settings bypass

1. Try to open the app (it will show a security warning)
2. Go to **System Settings** → **Privacy & Security**
3. Scroll down to the security message about "WeatherRadar Tracker"
4. Click **Open Anyway**
5. If this option doesn't appear, use Method 2 or 3 above

**Note for Tahoe**: Method 4 may not show the "Open Anyway" button. Use the terminal methods instead.

## Entitlements

The app uses `build/entitlements.mac.plist` which grants:

| Entitlement | Purpose |
|-------------|---------|
| `allow-unsigned-executable-memory` | Electron requires this for V8 engine |
| `allow-jit` | V8 JIT compilation |
| `disable-library-validation` | Load Electron framework libraries |
| `network.client` | Outbound API calls (NDBC, Argo, RainViewer, etc.) |
| `network.server` | Local WebSocket for Blitzortung lightning |
| `allow-dyld-environment-variables` | Electron runtime support |
| `app-sandbox` = false | App needs unrestricted network access |

## Code Signing (for distribution to others)

### Ad-hoc signing (no Apple Developer account needed)

This is what the build does by default (`"sign": "-"` in package.json). The app will run on **your** Mac but will be blocked on other Macs unless they also run the post-build script.

### Developer ID signing (for distribution to anyone)

1. Enroll in the [Apple Developer Program](https://developer.apple.com/programs/) ($99/year)
2. Create a **Developer ID Application** certificate in Apple Developer portal
3. Import it to your Mac's Keychain
4. Set environment variables:
   ```bash
   export CSC_LINK="Developer ID Application: Your Name (TEAMID)"
   # Or use the keychain directly — electron-builder finds it automatically
   ```
5. Build:
   ```bash
   npm run dist:mac
   ```

### Notarization (required for Gatekeeper compatibility on macOS 10.15+)

After signing with a Developer ID, notarize the app:

```bash
export APPLE_ID="your-apple-id@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="app-specific-password"
export APPLE_TEAM_ID="your-team-id"
npm run dist:mac
```

electron-builder will automatically notarize after signing. Get an app-specific password at [appleid.apple.com](https://appleid.apple.com) → Account → App-Specific Passwords.

## Running the Built App

### From DMG:
1. Run `bash scripts/mac-post-install.sh` (or manually remove quarantine)
2. Open the `.dmg` file
3. Drag **WeatherRadar Tracker** to your **Applications** folder
4. Launch from Applications or Spotlight

### From terminal:
```bash
open "dist-app/mac-arm64/WeatherRadar Tracker.app"
```

## App Icon

The build config references `build/icon.icns` for the macOS icon. If this file doesn't exist, electron-builder will use a default Electron icon.

To add a custom icon:
1. Create a 1024x1024 PNG of your icon
2. Convert to `.icns` using:
   ```bash
   mkdir icon.iconset
   sips -z 16 16     icon.png --out icon.iconset/icon_16x16.png
   sips -z 32 32     icon.png --out icon.iconset/icon_16x16@2x.png
   sips -z 32 32     icon.png --out icon.iconset/icon_32x32.png
   sips -z 64 64     icon.png --out icon.iconset/icon_32x32@2x.png
   sips -z 128 128   icon.png --out icon.iconset/icon_128x128.png
   sips -z 256 256   icon.png --out icon.iconset/icon_128x128@2x.png
   sips -z 256 256   icon.png --out icon.iconset/icon_256x256.png
   sips -z 512 512   icon.png --out icon.iconset/icon_256x256@2x.png
   sips -z 512 512   icon.png --out icon.iconset/icon_512x512.png
   sips -z 1024 1024 icon.png --out icon.iconset/icon_512x512@2x.png
   iconutil -c icns icon.iconset -o build/icon.icns
   rm -rf icon.iconset
   ```

## Troubleshooting

### "WeatherRadar Tracker cannot be opened because it is from an unidentified developer"
This is Gatekeeper blocking the ad-hoc signed app. Run:
```bash
sudo xattr -rd com.apple.quarantine "/Applications/WeatherRadar Tracker.app"
```

### "The application cannot be opened for the developer cannot be verified"
Tahoe-specific issue. Run:
```bash
sudo spctl --master-disable
open "/Applications/WeatherRadar Tracker.app"
sudo spctl --master-enable
```

### App crashes immediately on launch
The entitlements may not have been applied. Re-sign manually:
```bash
codesign --force --deep --sign - --entitlements build/entitlements.mac.plist "/Applications/WeatherRadar Tracker.app"
```

### "Electron failed to install"
```bash
rm -rf node_modules/electron
npm install electron
```

### Native module errors
If any native modules fail to build for arm64:
```bash
npm rebuild
```

### App opens but shows blank screen
Check that the renderer built correctly:
```bash
npm run build:renderer
ls dist-renderer/index.html
```

### Port 5173 already in use (dev mode)
```bash
npx kill-port 5173
npm run dev
```

## File Structure After Build

```
dist-app/
├── WeatherRadar Tracker-1.0.0.dmg          # macOS installer
├── WeatherRadar Tracker-1.0.0-arm64.dmg     # Apple Silicon specific
├── mac-arm64/
│   └── WeatherRadar Tracker.app             # Unpacked app bundle
└── builder-effective-config.yaml            # Build config used
```

## Quick Start Summary (Tahoe 26.3)

```bash
# 1. Clone and install
git clone https://github.com/harrythebear18-lab/WeatherRadar.git
cd WeatherRadar
npm install

# 2. Build
npm run dist:mac

# 3. Fix Gatekeeper
bash scripts/mac-post-install.sh

# 4. Run
open "dist-app/mac-arm64/WeatherRadar Tracker.app"
```
