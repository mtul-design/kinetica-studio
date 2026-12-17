// Новый проект-ролик: tools\node\node.exe tools\scripts\new-project.mjs <имя_латиницей> [--vertical] [--duration=<секунды>] [--fps=<n>]
// По умолчанию: 1920x1080, 60 fps, 15 с (900 кадров), без звука; --vertical: 1080x1920 со звуком.
// Длительность не ограничена 15 секундами: любой положительный --duration, число кадров = round(секунды * fps).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(TOOLS_DIR, '..');
const args = process.argv.slice(2);
const flags = {};
const positional = [];
for (const a of args) {
  if (a.startsWith('--')) {
    const [k, v = 'true'] = a.slice(2).split('=');
    flags[k] = v;
  } else positional.push(a);
}
const name = positional[0];
if (!name || !/^[a-z0-9_]+$/.test(name)) {
  console.error('Ошибка: tools\\node\\node.exe tools\\scripts\\new-project.mjs <имя_проекта> [--vertical] [--duration=секунды] [--fps=60]');
  process.exit(1);
}
const fps = flags.fps !== undefined ? Number(flags.fps) : 60;
const durationSeconds = flags.duration !== undefined ? Number(flags.duration) : 15;
if (!Number.isInteger(fps) || fps < 1 || fps > 240) {
  console.error('Ошибка: --fps должен быть целым числом от 1 до 240');
  process.exit(1);
}
if (!(durationSeconds > 0)) {
  console.error('Ошибка: --duration должен быть положительным числом секунд (например 15, 30, 120)');
  process.exit(1);
}
const durationInFrames = Math.max(1, Math.round(durationSeconds * fps));
const vertical = flags.vertical === 'true';

const src = path.join(ROOT, 'projects', '_template');
const dest = path.join(ROOT, 'projects', name);
if (fs.existsSync(dest)) {
  console.error(`Проект уже есть: ${dest}`);
  process.exit(1);
}

fs.cpSync(src, dest, { recursive: true });
const compId = name
  .split('_')
  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
  .join('');
let index = fs.readFileSync(path.join(dest, 'index.tsx'), 'utf8').split('TemplatePreview').join(compId);
fs.writeFileSync(path.join(dest, 'index.tsx'), index);

const project = {
  width: vertical ? 1080 : 1920,
  height: vertical ? 1920 : 1080,
  fps,
  durationInFrames,
  audio: vertical,
  durationSeconds: Number(durationSeconds),
};
fs.writeFileSync(path.join(dest, 'project.json'), JSON.stringify(project, null, 2) + '\n');

if (vertical) {
  const videoPath = path.join(dest, 'Video.tsx');
  fs.appendFileSync(videoPath, '\n// Горизонталь/вертикаль также задаётся в project.json; экспорт нужен старому общему Root.tsx.\nexport const vertical = true;\n');
}

console.log(`Создан проект: ${dest}`);
console.log(`Композиция: ${compId} (${project.width}x${project.height}, ${fps} fps, ${durationInFrames} кадров = ${(durationInFrames / fps).toFixed(2)} с${vertical ? ', со звуком' : ', без звука'})`);
console.log(`Предпросмотр: tools\\node\\node.exe tools\\scripts\\studio.mjs ${name} --no-open  →  http://localhost:3100/${compId}`);
console.log(`Кадры: tools\\node\\node.exe tools\\scripts\\qa-stills.mjs ${compId} 0,${Math.round(durationInFrames / 2)},${durationInFrames - 1} --entry=projects/${name}/index.tsx`);
console.log(`Рендер: (cd tools; ..\\tools\\node\\node.exe node_modules/@remotion/cli/remotion-cli.js render ../projects/${name}/index.tsx ${compId} ../projects/${name}/out/${name}.mp4 --gl=angle)`);
