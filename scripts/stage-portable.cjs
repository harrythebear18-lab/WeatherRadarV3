/**
 * Stage a portable build for USB deployment
 *
 * Usage: node scripts/stage-portable.cjs
 *
 * Creates a self-contained folder in dist-portable/ with:
 * - The built Electron app
 * - The built renderer
 * - A launch script
 * - Version info
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const STAGE_DIR = path.join(ROOT, 'dist-portable');

function run(cmd) {
  console.log(`[stage] ${cmd}`);
  execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`[stage] WARNING: source not found: ${src}`);
    return;
  }
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function main() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const version = pkg.version || '0.0.0';
  const platform = process.platform;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  console.log(`[stage] Building portable package v${version} for ${platform}`);

  // Clean staging area
  if (fs.existsSync(STAGE_DIR)) {
    fs.rmSync(STAGE_DIR, { recursive: true });
  }
  fs.mkdirSync(STAGE_DIR, { recursive: true });

  // Step 1: Build renderer
  console.log('[stage] Building renderer...');
  run('npm run build:renderer');

  // Step 2: Build electron
  console.log('[stage] Building electron...');
  run('npm run build:electron');

  // Step 3: Copy built artifacts
  console.log('[stage] Copying build artifacts...');
  copyDir(path.join(ROOT, 'dist-renderer'), path.join(STAGE_DIR, 'dist-renderer'));
  copyDir(path.join(ROOT, 'dist-electron'), path.join(STAGE_DIR, 'dist-electron'));

  // Step 4: Copy package.json (needed for electron to find main entry)
  fs.copyFileSync(
    path.join(ROOT, 'package.json'),
    path.join(STAGE_DIR, 'package.json')
  );

  // Step 5: Copy entire node_modules (includes electron + all transitive deps)
  console.log('[stage] Copying node_modules (this may take a minute)...');
  const nodeModulesDir = path.join(ROOT, 'node_modules');
  if (fs.existsSync(nodeModulesDir)) {
    copyDir(nodeModulesDir, path.join(STAGE_DIR, 'node_modules'));
  } else {
    console.warn('[stage] WARNING: node_modules not found');
  }

  // Step 6: Create launch scripts
  if (platform === 'win32') {
    fs.writeFileSync(
      path.join(STAGE_DIR, 'launch.bat'),
      `@echo off\r\ncd /d "%~dp0"\r\nnpx electron .\r\npause\r\n`
    );
  } else {
    fs.writeFileSync(
      path.join(STAGE_DIR, 'launch.sh'),
      `#!/bin/bash\ncd "$(dirname "$0")"\nnpx electron .\n`
    );
    fs.chmodSync(path.join(STAGE_DIR, 'launch.sh'), 0o755);
  }

  // Step 7: Write version info
  const versionInfo = {
    app: pkg.productName || 'WeatherRadar Tracker',
    version,
    platform,
    stagedAt: timestamp,
    nodeVersion: process.version,
    instructions: platform === 'win32'
      ? 'Run launch.bat to start the app'
      : 'Run ./launch.sh to start the app',
  };
  fs.writeFileSync(
    path.join(STAGE_DIR, 'VERSION.json'),
    JSON.stringify(versionInfo, null, 2)
  );

  // Step 8: Write README
  fs.writeFileSync(
    path.join(STAGE_DIR, 'README.txt'),
    `WeatherRadar Tracker v${version}\n` +
    `Staged: ${timestamp}\n` +
    `Platform: ${platform}\n\n` +
    `To run:\n` +
    (platform === 'win32'
      ? '  Double-click launch.bat\n\n'
      : '  Run ./launch.sh in terminal\n\n') +
    `Requires Node.js installed on the target machine.\n` +
    `To update: replace all files in this folder with a new staged build.\n`
  );

  console.log(`\n[stage] Done! Portable build staged at:`);
  console.log(`  ${STAGE_DIR}`);
  console.log(`\n[stage] Copy this entire folder to your USB drive.`);
  console.log(`[stage] Version: ${version} | Platform: ${platform} | Staged: ${timestamp}`);
}

main();
