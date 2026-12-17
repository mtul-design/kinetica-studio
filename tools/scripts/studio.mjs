// Живой предпросмотр Remotion Studio: tools\node\node.exe tools\scripts\studio.mjs [<имя_проекта>] [--port=3100] [--no-open]
// Без имени открывает общий вход (tools/src/index.ts) со всеми проектами из projects/*/Video.tsx.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(TOOLS_DIR, '..');
const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const name = args.find((a) => !a.startsWith('--'));

let entry;
let publicDir = path.join(TOOLS_DIR, 'public');
if (name) {
  const projectDir = path.join(ROOT, 'projects', name);
  if (!fs.existsSync(path.join(projectDir, 'index.tsx'))) {
    console.error(`Нет проекта: ${projectDir}`);
    process.exit(1);
  }
  entry = path.join(projectDir, 'index.tsx');
  if (fs.existsSync(path.join(projectDir, 'public'))) publicDir = path.join(projectDir, 'public');
} else {
  const projectsDir = path.join(ROOT, 'projects');
  const projects = fs.existsSync(projectsDir)
    ? fs.readdirSync(projectsDir).filter((d) => !d.startsWith('_') && fs.existsSync(path.join(projectsDir, d, 'Video.tsx')))
    : [];
  entry = projects.length === 1 ? path.join(projectsDir, projects[0], 'index.tsx') : path.join(TOOLS_DIR, 'src', 'index.ts');
}

const port = flags.port || '3100';
const cli = path.join(TOOLS_DIR, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
const cliArgs = [cli, 'studio', entry, `--port=${port}`, `--public-dir=${publicDir}`];
if ('no-open' in flags) cliArgs.push('--no-open');

const child = spawn(process.execPath, cliArgs, { cwd: TOOLS_DIR, stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
