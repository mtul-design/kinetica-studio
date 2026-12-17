// Look-dev preview: cheap start/mid/end stills for manifest scenes + contact sheet.
// Blender frames are rendered from the generated .blend at reduced resolution/samples;
// Remotion stills reuse scripts/qa-stills.mjs. No scene clips are produced.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, TOOLS_DIR, ensureDir, loadConfig, resolvePublicDir, runProcess } from './tools.mjs';
import { getAdapter } from '../engines/index.mjs';
import { makeContactSheet } from '../engines/ffmpeg.mjs';

const BLENDER_ENGINES = {
  workbench: 'BLENDER_WORKBENCH',
  eevee: 'BLENDER_EEVEE',
  cycles: 'CYCLES',
  BLENDER_WORKBENCH: 'BLENDER_WORKBENCH',
  BLENDER_EEVEE: 'BLENDER_EEVEE',
  CYCLES: 'CYCLES',
};

export function resolvePreviewFrames(durationFrames, framesSpec) {
  const max = Math.max(0, Number(durationFrames) - 1);
  let frames;
  if (framesSpec === undefined || framesSpec === null || framesSpec === '' || framesSpec === true) {
    frames = [0, Math.round(max / 2), max];
  } else {
    const list = []
      .concat(framesSpec)
      .flatMap((v) => String(v).split(','))
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    frames = list.length ? list : [0, Math.round(max / 2), max];
  }
  return [...new Set(frames.map((n) => Math.min(max, Math.max(0, Math.round(n)))))];
}

function blenderOverrideExpr({ scale, samples, engine }) {
  const lines = ['import bpy', 's = bpy.context.scene'];
  lines.push(`s.render.resolution_percentage = ${Math.round(scale)}`);
  if (engine) lines.push(`s.render.engine = '${engine}'`);
  lines.push(`if s.render.engine == 'CYCLES':`, `    s.cycles.samples = ${Math.round(samples)}`);
  lines.push(`elif s.render.engine == 'BLENDER_EEVEE' and hasattr(s, 'eevee'):`, `    s.eevee.taa_render_samples = ${Math.round(samples)}`);
  return lines.join('\n');
}

async function previewBlenderScene(projectDir, manifest, scene, opts) {
  const { config, framesSpec, scale, samples, blenderEngine } = opts;
  const adapter = getAdapter('blender');
  adapter.validate(scene, { projectDir });
  const generated = await adapter.generate(projectDir, scene, { config, manifest, projectDir });
  const tool = adapter.resolve(config);
  if (!tool.found) throw new Error('preview: blender executable not found');
  const frames = resolvePreviewFrames(scene.durationFrames, framesSpec);
  const outDir = path.join(projectDir, 'previews', 'lookdev', scene.id);
  ensureDir(outDir);
  const expr = blenderOverrideExpr({ scale, samples, engine: blenderEngine });
  const rendered = [];
  for (const localFrame of frames) {
    const blenderFrame = localFrame + 1; // Blender scenes are keyed on frames 1..N.
    const tmpStem = `tmp_${localFrame}_`;
    for (const name of fs.readdirSync(outDir)) {
      if (name.startsWith(tmpStem)) fs.rmSync(path.join(outDir, name), { force: true });
    }
    const prefix = path.join(outDir, tmpStem);
    const res = await runProcess(
      tool.path,
      ['-b', generated.blendPath, '-noaudio', '--python-expr', expr, '-o', prefix, '-f', String(blenderFrame)],
      { cwd: projectDir, timeoutMs: Number(opts.timeoutMs) || 300000 }
    );
    const produced = fs
      .readdirSync(outDir)
      .filter((name) => name.startsWith(tmpStem) && name.endsWith('.png'))
      .sort()
      .pop();
    if (res.code !== 0 || !produced) {
      throw new Error(`preview: Blender failed on ${scene.id} frame ${localFrame} (exit ${res.code}): ${(res.stderr || res.stdout).slice(-1200)}`);
    }
    const dest = path.join(outDir, `f${String(localFrame).padStart(4, '0')}.png`);
    fs.renameSync(path.join(outDir, produced), dest);
    rendered.push({ localFrame, file: dest });
  }
  const sheet = await makeSheet(projectDir, manifest, scene, rendered, config);
  return { sceneId: scene.id, engine: 'blender', frames: rendered, sheet };
}

async function previewRemotionScene(projectDir, manifest, scene, opts) {
  const { framesSpec } = opts;
  const frames = resolvePreviewFrames(scene.durationFrames, framesSpec);
  const start = scene.startFrame ?? 0;
  const compFrames = frames.map((f) => start + f);
  const outDir = path.join(projectDir, 'previews', 'lookdev', scene.id);
  ensureDir(outDir);
  const sheet = path.join(projectDir, 'previews', 'lookdev', `${scene.id}_sheet.png`);
  const entryAbs = path.resolve(projectDir, scene.entry);
  const qaStills = path.join(TOOLS_DIR, 'scripts', 'qa-stills.mjs');
  const vertical = manifest.format.height > manifest.format.width;
  const res = await runProcess(
    process.execPath,
    [
      qaStills,
      scene.composition,
      compFrames.join(','),
      outDir,
      `--entry=${entryAbs}`,
      `--public-dir=${resolvePublicDir(projectDir)}`,
      `--grid=${sheet}`,
      `--cols=${Math.min(3, frames.length)}`,
      `--width=${vertical ? 320 : 480}`,
    ],
    { cwd: ROOT, timeoutMs: Number(opts.timeoutMs) || 300000 }
  );
  if (res.code !== 0 || !fs.existsSync(sheet)) {
    throw new Error(`preview: Remotion stills failed for ${scene.id}: ${(res.stderr || res.stdout).slice(-1200)}`);
  }
  const rendered = frames.map((localFrame, i) => ({
    localFrame,
    compositionFrame: compFrames[i],
    file: path.join(outDir, `f${String(compFrames[i]).padStart(4, '0')}.png`),
  }));
  // Reuse makeSheet labels/output path only when needed; qa-stills already wrote the sheet.
  return { sceneId: scene.id, engine: 'remotion', frames: rendered, sheet };
}

async function makeSheet(projectDir, manifest, scene, rendered, config) {
  const vertical = manifest.format.height > manifest.format.width;
  const sheet = path.join(projectDir, 'previews', 'lookdev', `${scene.id}_sheet.png`);
  await makeContactSheet(
    rendered.map((r) => r.file),
    rendered.map((r) => `f${r.localFrame}`),
    sheet,
    { config, cols: rendered.length, tileWidth: vertical ? 320 : 480 }
  );
  return sheet;
}

export async function renderPreviews(projectDir, manifest, opts = {}) {
  const config = opts.config ?? loadConfig();
  const selected = Array.isArray(opts.scenes) && opts.scenes.length ? opts.scenes : manifest.scenes.map((s) => s.id);
  const unknown = selected.filter((id) => !manifest.scenes.some((s) => s.id === id));
  if (unknown.length) throw new Error(`preview: unknown scene id(s): ${unknown.join(', ')}`);
  const engineRaw = opts.engine ? String(opts.engine) : null;
  const blenderEngine = engineRaw ? BLENDER_ENGINES[engineRaw] ?? BLENDER_ENGINES[engineRaw.toLowerCase()] : null;
  if (engineRaw && !blenderEngine) throw new Error(`preview: unknown --engine '${engineRaw}' (use workbench, eevee or cycles)`);
  const scale = opts.scale === undefined ? 50 : Number(opts.scale);
  const samples = opts.samples === undefined ? 8 : Number(opts.samples);
  if (!(scale > 0 && scale <= 100)) throw new Error('preview: --scale must be 1..100');
  if (!(samples >= 1 && samples <= 512)) throw new Error('preview: --samples must be 1..512');
  const previewOpts = {
    config,
    framesSpec: opts.frames,
    scale,
    samples,
    blenderEngine,
    timeoutMs: opts.timeoutMs,
  };
  const results = [];
  for (const id of selected) {
    const scene = manifest.scenes.find((s) => s.id === id);
    const result =
      scene.engine === 'blender'
        ? await previewBlenderScene(projectDir, manifest, scene, previewOpts)
        : await previewRemotionScene(projectDir, manifest, scene, previewOpts);
    results.push(result);
    opts.onLog?.(`preview ${scene.id} (${scene.engine}): ${result.frames.map((f) => `f${f.localFrame}`).join(', ')} → ${path.relative(ROOT, result.sheet).replace(/\\/g, '/')}`);
  }
  return results;
}
