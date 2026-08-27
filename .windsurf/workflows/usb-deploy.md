---
description: Stage a portable build for USB deployment and keep it updated
---

# USB Portable Deployment

## Initial Setup

### Stage the portable build

```bash
npm run stage
```

This creates a self-contained `dist-portable/` folder with:
- Built renderer (`dist-renderer/`)
- Compiled Electron main process (`dist-electron/`)
- Runtime dependencies (`node_modules/electron/` + other deps)
- `launch.bat` (Windows) or `launch.sh` (macOS/Linux)
- `VERSION.json` with build metadata
- `README.txt` with quick instructions

### Copy to USB

1. Run `npm run stage`
2. Copy the entire `dist-portable/` folder to your USB drive
3. On the target machine, open the folder and run `launch.bat` (Windows) or `./launch.sh` (Mac/Linux)

**Requirement**: The target machine must have Node.js installed (`npx electron` is used to launch).

## Keeping the USB Copy Updated

After making code changes:

```bash
# 1. Stage a fresh build
npm run stage

# 2. Copy the new dist-portable/ contents to your USB drive
#    (overwrite all files in the existing USB folder)
```

The `VERSION.json` file in the staged folder shows the build timestamp so you can verify which version is on the USB.

### Quick update workflow

```bash
# One-liner: clean, stage, and show what changed
npm run stage:clean && npm run stage && cat dist-portable/VERSION.json
```

## Alternative: Full Platform Installer

For machines without Node.js, use the platform-specific installer builds instead:

```bash
npm run dist:win    # Creates .exe installer in dist-app/
npm run dist:mac    # Creates .dmg installer in dist-app/
npm run dist:linux  # Creates .AppImage in dist-app/
```

These don't require Node.js on the target machine.

## What Gets Staged

| Path | Contents |
|------|----------|
| `dist-renderer/` | React app (HTML, JS, CSS) |
| `dist-electron/` | Compiled Electron main process |
| `node_modules/electron/` | Electron runtime binary |
| `node_modules/<deps>/` | Runtime npm dependencies |
| `package.json` | App metadata and entry point |
| `launch.bat` / `launch.sh` | Platform launch script |
| `VERSION.json` | Build version, platform, timestamp |
| `README.txt` | Quick start instructions |

## Troubleshooting

### "npx electron not found" on target machine
The target machine needs Node.js. Install from [nodejs.org](https://nodejs.org) or run `npm install -g electron` on it.

### App shows blank screen
The renderer build may be stale. Re-run `npm run stage` to rebuild from source.

### Port 5173 error
This shouldn't happen with the staged build (it loads from files, not a dev server). If it does, ensure you're running `launch.bat`/`launch.sh` and not `npm run dev`.
