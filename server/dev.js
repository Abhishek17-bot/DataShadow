import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

const apiProc = spawn(process.execPath, ['server/index.js'], {
  stdio: 'inherit',
});

const viteProc = spawn(npxCmd, ['vite'], {
  stdio: 'inherit',
  shell: isWin,
});

function shutdown() {
  apiProc.kill();
  viteProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
apiProc.on('exit', (code) => {
  if (code && code !== 0) shutdown();
});
viteProc.on('exit', (code) => {
  if (code && code !== 0) shutdown();
});
