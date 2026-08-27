# Building WeatherRadar Tracker for macOS

## Prerequisites

- **macOS 11+** (Big Sur or later recommended)
- **Node.js 18+** — install via [nodejs.org](https://nodejs.org) or Homebrew:
  ```bash
  brew install node
  ```
- **Xcode Command Line Tools** (for native module compilation):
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
- Package everything into a `.dmg` installer using `electron-builder`

The output will be in `dist-app/`:
- `WeatherRadar Tracker-<version>.dmg` — drag-and-drop installer
- `mac-arm64/` or `mac-x64/` — unpacked `.app` bundle

### 2. Architecture notes

electron-builder will produce builds for the host architecture:
- On **Apple Silicon** (M1/M2/M3) → `arm64` build
- On **Intel** Macs → `x64` build

To build a **Universal** binary (both architectures):

```bash
npm run build && electron-builder --mac --universal
```

### 3. Code signing (optional but recommended for distribution)

For local or personal use, code signing is not required. To distribute:

1. Enroll in the [Apple Developer Program](https://developer.apple.com/programs/)
2. Set environment variables:
   ```bash
   export CSC_LINK="path/to/your/developer-id-certificate.p12"
   export CSC_KEY_PASSWORD="your-password"
   ```
3. Run the build:
   ```bash
   npm run dist:mac
   ```

For notarization (required for Gatekeeper compatibility on macOS 10.15+):

```bash
export APPLE_ID="your-apple-id@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="app-specific-password"
export APPLE_TEAM_ID="your-team-id"
npm run dist:mac
```

electron-builder will automatically notarize the app after signing.

## Running the Built App

### From DMG:
1. Open the `.dmg` file
2. Drag **WeatherRadar Tracker** to your **Applications** folder
3. Launch from Applications or Spotlight

### First launch warning:
If the app is not code-signed, macOS will show "WeatherRadar Tracker cannot be opened because it is from an unidentified developer."

To bypass:
- **Right-click** the app → **Open** → **Open** in the dialog
- Or go to **System Settings** → **Privacy & Security** → click **Open Anyway**

## App Icon

The build config references `build/icon.icns` for the macOS icon. If this file doesn't exist, electron-builder will use a default Electron icon.

To add a custom icon:
1. Create a 1024x1024 PNG of your icon
2. Convert to `.icns` using:
   ```bash
   # Using iconutil (built into macOS)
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
├── WeatherRadar Tracker-1.0.0.dmg      # macOS installer
├── WeatherRadar Tracker-1.0.0-arm64.dmg # Apple Silicon specific
├── mac-arm64/
│   └── WeatherRadar Tracker.app         # Unpacked app bundle
└── builder-effective-config.yaml        # Build config used
```
