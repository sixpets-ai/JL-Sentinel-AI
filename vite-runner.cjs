const { spawn } = require('child_process');
const p = spawn('npx', ['vite', '--force', '--host', '127.0.0.1'], {
  stdio: 'inherit',
  cwd: process.cwd(),
  shell: true
});
p.on('exit', (code) => process.exit(code));
