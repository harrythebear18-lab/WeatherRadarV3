process.env.NODE_ENV = process.env.NODE_ENV || 'development';
delete process.env.ELECTRON_RUN_AS_NODE;

const { spawn } = require('child_process');
const path = require('path');
const electronExe = process.platform === 'win32'
  ? path.join(__dirname, '..', 'node_modules', 'electron', 'dist', 'electron.exe')
  : path.join(__dirname, '..', 'node_modules', 'electron', 'dist', 'Electron.app', 'Contents', 'MacOS', 'Electron');
const electron = spawn(electronExe, ['.'], { env: process.env, stdio: 'inherit', cwd: process.cwd() });

electron.on('exit', (code) => {
  process.exitCode = code ?? 0;
});
