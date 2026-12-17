// Скачивает звук со стока в tools/public/audio/: tools\node\node.exe tools\scripts\fetch-sound.mjs <url> <имя-файла.mp3>
// После скачивания допиши источник и лицензию в tools/public/audio/SOURCES.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [url, name] = process.argv.slice(2);
if (!url || !name || !/\.(mp3|wav|ogg|m4a)$/i.test(name)) {
  console.error('Запуск: tools\\node\\node.exe tools\\scripts\\fetch-sound.mjs <url> <имя-файла.mp3|wav|ogg|m4a>');
  process.exit(1);
}
const outDir = path.join(TOOLS_DIR, 'public', 'audio');
fs.mkdirSync(outDir, { recursive: true });
const res = await fetch(url);
if (!res.ok) {
  console.error(`Не скачалось: HTTP ${res.status}`);
  process.exit(1);
}
const buf = Buffer.from(await res.arrayBuffer());
if (buf.length < 200) {
  console.error('Файл слишком маленький — похоже, это не аудио.');
  process.exit(1);
}
const dest = path.join(outDir, name);
fs.writeFileSync(dest, buf);
console.log(`Скачано: tools/public/audio/${name} (${buf.length} байт). Не забудь строку в tools/public/audio/SOURCES.md.`);
