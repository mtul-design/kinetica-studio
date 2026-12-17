import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, selectComposition, renderStill } from '@remotion/renderer';

const args = process.argv.slice(2);
const positional = [];
const flags = {};

for (const a of args) {
  if (a.startsWith('--')) {
    const [k, v = 'true'] = a.slice(2).split('=');
    flags[k] = v;
  } else {
    positional.push(a);
  }
}

const compositionId = positional[0];
const framesArg = positional[1] || 'auto';
const outDirArg = positional[2];

if (!compositionId) {
  console.error(
    'Usage: node tools/scripts/qa-stills.mjs <CompositionId> <frames-csv|auto> [out-dir] [--cols=5] [--width=360] [--entry=projects/<name>/index.tsx] [--public-dir=dir]'
  );
  process.exit(1);
}

const TOOLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(TOOLS_DIR, '..');
const originalCwd = process.cwd();
const entryPoint = flags.entry ? path.resolve(ROOT, flags.entry) : path.join(TOOLS_DIR, 'src', 'index.ts');
const publicDir = flags['public-dir'] ? path.resolve(ROOT, flags['public-dir']) : path.join(TOOLS_DIR, 'public');
const outDir = path.resolve(
  outDirArg || path.join(TOOLS_DIR, 'cache', 'stills', compositionId)
);
const bundleDir = path.join(TOOLS_DIR, 'cache', 'qa-bundle', compositionId);
const tmpDir = path.join(TOOLS_DIR, 'cache', 'tmp');

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(bundleDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

// Keep all temp files off Disk C:
process.env.TEMP = tmpDir;
process.env.TMP = tmpDir;

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browserExecutable = fs.existsSync(chromePath) ? chromePath : undefined;

const t0 = Date.now();

const serveUrl = await bundle({
  entryPoint,
  outDir: bundleDir,
  publicDir,
  enableCaching: false, // иначе node_modules/.cache разрастается на гигабайты
  onProgress: () => {},
});

// Run inside tools/ so Remotion's browser cache lives in tools/node_modules/.remotion, never at root.
process.chdir(TOOLS_DIR);
const browser = await openBrowser('chrome', {
  browserExecutable,
  chromiumOptions: {
    headless: true,
    gl: 'angle',
  },
});
process.chdir(originalCwd);

let renderedFiles = [];
let frameList = [];
let compWidth = 1080;
let compHeight = 1920;

try {
  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    puppeteerInstance: browser,
  });

  compWidth = composition.width;
  compHeight = composition.height;
  const maxFrame = Math.max(0, composition.durationInFrames - 1);

  if (framesArg === 'auto') {
    const count = Math.min(10, composition.durationInFrames);
    const set = new Set();
    for (let i = 0; i < count; i++) {
      const f = count === 1 ? 0 : Math.round((i / (count - 1)) * maxFrame);
      set.add(Math.min(maxFrame, Math.max(0, f)));
    }
    frameList = [...set].sort((a, b) => a - b);
  } else {
    frameList = framesArg
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n))
      .map((n) => Math.min(maxFrame, Math.max(0, Math.round(n))));
    // Deduplicate while preserving order
    frameList = [...new Set(frameList)];
  }

  if (frameList.length === 0) {
    throw new Error('No valid frame numbers provided.');
  }

  for (const frame of frameList) {
    const fname = `f${String(frame).padStart(4, '0')}.png`;
    const filePath = path.join(outDir, fname);
    await renderStill({
      composition,
      serveUrl,
      output: filePath,
      frame,
      imageFormat: 'png',
      puppeteerInstance: browser,
    });
    renderedFiles.push({ frame, filePath });
  }
} finally {
  await browser.close({ silent: true });
}

// Assemble labeled contact-sheet grid via FFmpeg
const cols = Math.max(1, Number(flags.cols) || Math.min(5, renderedFiles.length));
const rows = Math.ceil(renderedFiles.length / cols);
const defaultTileW = compWidth >= compHeight ? 480 : 320;
const tileW = Math.max(160, Number(flags.width) || defaultTileW);
const gridPath = path.resolve(originalCwd, flags.grid || path.join(outDir, 'qa_grid.png'));

const winFont = 'C:\\Windows\\Fonts\\consola.ttf';
const fontOpt = fs.existsSync(winFont) ? `fontfile='C\\:/Windows/Fonts/consola.ttf':` : '';

function buildGrid(withLabels) {
  const ffArgs = ['-y'];
  for (const item of renderedFiles) {
    ffArgs.push('-i', item.filePath);
  }

  const filterParts = [];
  const streams = [];
  for (let i = 0; i < renderedFiles.length; i++) {
    const label = `f${String(renderedFiles[i].frame).padStart(4, '0')}`;
    const draw = withLabels
      ? `,drawbox=x=6:y=6:w=82:h=26:color=black@0.8:t=fill,drawtext=${fontOpt}text='${label}':x=13:y=11:fontsize=16:fontcolor=white`
      : '';
    filterParts.push(`[${i}:v]scale=${tileW}:-2${draw},setsar=1[v${i}]`);
    streams.push(`[v${i}]`);
  }
  filterParts.push(
    `${streams.join('')}concat=n=${renderedFiles.length}:v=1:a=0,tile=${cols}x${rows}:padding=8:margin=8:color=0x111116[out]`
  );

  ffArgs.push(
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[out]',
    '-frames:v',
    '1',
    '-update',
    '1',
    gridPath
  );

  return spawnSync('ffmpeg', ffArgs, { encoding: 'utf8' });
}

let ff = buildGrid(true);
if (ff.status !== 0) {
  // Fallback without drawtext if fontconfig is unavailable
  ff = buildGrid(false);
}
if (ff.status !== 0) {
  console.error('FFMPEG_GRID_FAILED:', ff.stderr?.slice(-500));
  process.exit(1);
}

const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`QA_STILLS_DIR: ${outDir}`);
console.log(`QA_GRID: ${gridPath}`);
console.log(`QA_FRAMES: ${frameList.join(',')}`);
console.log(`QA_COUNT: ${renderedFiles.length} (${cols}x${rows} grid, ${tileW}px/tile)`);
console.log(`QA_ELAPSED_SEC: ${elapsed}`);
