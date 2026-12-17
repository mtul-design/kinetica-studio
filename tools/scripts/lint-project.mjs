#!/usr/bin/env node
/**
 * Быстрая проверка проекта перед рендером (без браузера, доли секунды).
 *   tools\node\node.exe tools\scripts\lint-project.mjs <имя_проекта> [--strict]
 *
 * ОШИБКИ (проверка не пройдена):
 *   - таймеры браузера и CSS-анимации (setTimeout, requestAnimationFrame, @keyframes, transition:)
 *   - Math.random() (кадры должны быть одинаковыми при каждом рендере; для «живого» шума noise2D)
 *   - видео и картинки (<Video>, <Img>, импорт .mp4/.png и т.п.) — в сборке всё рисуется кодом
 *   - звук (<Audio>, импорт .wav/.mp3/...): запрещён в горизонтальных проектах, разрешён в вертикальных (1080x1920)
 *   - staticFile('...') на несуществующий файл в public/
 *   - импорт библиотек, которых нет в сборке
 *   - подчёркивания в id композиции
 * ПРЕДУПРЕЖДЕНИЯ (ошибка только с --strict):
 *   - текст мельче 24 px в сценах
 *   - резкое переключение Math.round() по кадрам
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(TOOLS_DIR, '..');
const args = process.argv.slice(2);
const strict = args.includes('--strict');
const projectName = args.find((a) => !a.startsWith('--'));

if (!projectName) {
  console.error('Запуск: tools\\node\\node.exe tools\\scripts\\lint-project.mjs <имя_проекта> [--strict]');
  process.exit(2);
}
const projectDir = path.join(ROOT, 'projects', projectName);
if (!fs.existsSync(projectDir)) {
  console.error(`Нет проекта: ${projectDir}`);
  process.exit(2);
}
const indexPath = path.join(projectDir, 'index.tsx');
const indexCode = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';
// Вертикальность берём из project.json (новые проекты) или из явных размеров в index.tsx (старые).
let vertical = /width=\{\s*1080\s*\}/.test(indexCode) && /height=\{\s*1920\s*\}/.test(indexCode);
const projectJsonPath = path.join(projectDir, 'project.json');
if (fs.existsSync(projectJsonPath)) {
  try {
    const cfg = JSON.parse(fs.readFileSync(projectJsonPath, 'utf8'));
    if (cfg.width && cfg.height) vertical = cfg.width === 1080 && cfg.height === 1920;
  } catch {
    errors.push(`projects/${projectName}/project.json: некорректный JSON`);
  }
}
let hasAudio = false;

const ALLOWED_IMPORTS = [
  'react', 'remotion',
  '@remotion/paths', '@remotion/shapes', '@remotion/noise', '@remotion/layout-utils',
  '@remotion/google-fonts/Inter', '@remotion/google-fonts/Manrope',
];

const errors = [];
const warnings = [];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'out'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length));
const rel = (file) => path.relative(ROOT, file).replace(/\\/g, '/');
const lineAt = (src, idx) => src.slice(0, idx).split('\n').length;

const files = walk(projectDir);
const codeFiles = files.filter((f) => /\.(tsx|ts)$/.test(f));

for (const file of codeFiles) {
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  const r = rel(file);
  const isScene = r.includes('/scenes/') || /Scene\w*\.tsx$/.test(r);

  for (const m of code.matchAll(/\b(setTimeout|setInterval|requestAnimationFrame)\s*\(/g))
    errors.push(`${r}:${lineAt(code, m.index)} таймер браузера '${m[1]}()' — анимация только от номера кадра`);
  for (const m of code.matchAll(/@keyframes\b/g))
    errors.push(`${r}:${lineAt(code, m.index)} CSS '@keyframes' — используй useCurrentFrame() и interpolate()`);
  for (const m of code.matchAll(/\btransition\s*:\s*['"`][^'"`]+['"`]/g))
    errors.push(`${r}:${lineAt(code, m.index)} CSS 'transition:' — кадры должны считаться от номера кадра`);
  for (const m of code.matchAll(/Math\.random\s*\(/g))
    errors.push(`${r}:${lineAt(code, m.index)} Math.random() — используй noise2D из '@remotion/noise'`);
  if (/<Audio\b/.test(code)) hasAudio = true;
  const bannedTag = vertical
    ? /<(img|video|audio|Img|Video|OffthreadVideo)\b/g
    : /<(img|video|audio|Img|Video|OffthreadVideo|Audio)\b/g;
  for (const m of code.matchAll(bannedTag))
    errors.push(
      `${r}:${lineAt(code, m.index)} <${m[1]}> — ${m[1] === 'Audio' ? '<Audio> разрешён только в вертикальных проектах (1080x1920)' : 'в сборке нет картинок и видео, всё рисуется кодом'}`,
    );
  const mediaRe = vertical
    ? /(?:from|import)\s*['"][^'"]+\.(mp4|webm|mov|png|jpe?g|webp|gif)['"]/gi
    : /(?:from|import)\s*['"][^'"]+\.(wav|mp3|ogg|m4a|mp4|webm|mov|png|jpe?g|webp|gif)['"]/gi;
  for (const m of code.matchAll(mediaRe)) {
    const ext = (m[0].match(/\.([a-z0-9]+)['"]$/i) || [])[1] || '';
    errors.push(`${r}:${lineAt(code, m.index)} импорт файла .${ext} — нельзя (звук только через staticFile в вертикальных проектах, картинок и видео нет)`);
  }
  for (const m of code.matchAll(/staticFile\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const relPath = m[1].replace(/^\/+/, '');
    const found = [path.join(projectDir, 'public', relPath), path.join(TOOLS_DIR, 'public', relPath)].some((p) => fs.existsSync(p));
    if (!found)
      errors.push(`${r}:${lineAt(code, m.index)} staticFile('${m[1]}') — нет файла ни в projects/${projectName}/public/${relPath}, ни в tools/public/${relPath}`);
  }

  for (const m of code.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)) {
    const mod = m[1];
    if (mod.startsWith('.') || mod.startsWith('/')) continue;
    if (!ALLOWED_IMPORTS.includes(mod))
      errors.push(`${r}:${lineAt(code, m.index)} импорт '${mod}' — в сборке только: ${ALLOWED_IMPORTS.join(', ')}`);
  }

  if (isScene) {
    const small = [];
    for (const m of code.matchAll(/\bfontSize\s*:\s*(\d+(?:\.\d+)?)\b/g)) {
      const sz = parseFloat(m[1]);
      if (sz > 0 && sz < 24) small.push(`L${lineAt(code, m.index)}(${sz}px)`);
    }
    if (small.length) warnings.push(`${r}: текст мельче 24 px: ${small.slice(0, 8).join(', ')}${small.length > 8 ? ' …' : ''}`);
    for (const m of code.matchAll(/\b(?:tab|activeTab|tabIndex|slide|step)\s*=\s*Math\.round\s*\(/g))
      warnings.push(`${r}:${lineAt(code, m.index)} резкое переключение через Math.round() — делай плавный переход`);
  }
}

if (vertical && !hasAudio) warnings.push(`${projectName}: вертикальный проект без <Audio> — формат вертикали делается со звуком`);
if (vertical && hasAudio && !fs.existsSync(path.join(TOOLS_DIR, 'public', 'audio', 'SOURCES.md')))
  warnings.push(`${projectName}: нет tools/public/audio/SOURCES.md — запиши источники и лицензии звуков`);

for (const rootFile of [path.join(TOOLS_DIR, 'src', 'Root.tsx'), path.join(projectDir, 'index.tsx')]) {
  if (!fs.existsSync(rootFile)) continue;
  const code = stripComments(fs.readFileSync(rootFile, 'utf8'));
  for (const m of code.matchAll(/\bid\s*=\s*["']([^"']*_[^"']*)["']/g))
    errors.push(`${rel(rootFile)}:${lineAt(code, m.index)} id="${m[1]}" с подчёркиванием — только латиница, цифры и дефисы`);
}

console.log(`\n[lint-project] ${projectName}: ошибок ${errors.length}, предупреждений ${warnings.length}`);
for (const e of errors) console.log(`  ОШИБКА: ${e}`);
for (const w of warnings) console.log(`  ВНИМАНИЕ: ${w}`);
if (errors.length > 0 || (strict && warnings.length > 0)) process.exit(1);
console.log('  OK');
