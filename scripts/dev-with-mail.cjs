const { spawn } = require('child_process');

const children = [];

const startProcess = (command, args, label, color) => {
  const child = spawn(command, args, {
    stdio: 'pipe',
    shell: true,
    env: process.env,
  });

  const prefix = `\x1b[${color}m[${label}]\x1b[0m`;

  child.stdout.on('data', (data) => {
    process.stdout.write(`${prefix} ${data}`);
  });

  child.stderr.on('data', (data) => {
    process.stderr.write(`${prefix} ${data}`);
  });

  child.on('exit', (code) => {
    process.stdout.write(`${prefix} exited with code ${code}\n`);
  });

  children.push(child);
};

startProcess('npx', ['vite'], 'vite', '36');
startProcess('python', ['app.py'], 'mail-api', '33');

const stopAll = () => {
  children.forEach((child) => {
    if (!child.killed) {
      child.kill();
    }
  });
  process.exit(0);
};

process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);
