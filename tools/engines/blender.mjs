// Blender engine adapter: builds .blend projects with Python and renders resumable chunks headlessly.
import fs from 'node:fs';
import path from 'node:path';
import { EngineUnavailableError, MotionEngineAdapter } from './base.mjs';
import {
  ROOT,
  TOOLS_DIR,
  ensureDir,
  loadConfig,
  readJson,
  resolveTool,
  runProcess,
  writeJsonAtomic,
} from '../core/tools.mjs';
import { encodeImageSequence, extractFrame, probe } from './ffmpeg.mjs';

const ALLOWED_ENGINES = ['BLENDER_EEVEE', 'CYCLES', 'BLENDER_WORKBENCH'];
const LIB_DIR = path.join(TOOLS_DIR, 'engines', 'blender', 'templates');

export class BlenderAdapter extends MotionEngineAdapter {
  constructor() {
    super('blender');
  }

  resolve(config = loadConfig()) {
    return resolveTool('blender', config);
  }

  async health(config = loadConfig()) {
    const tool = this.resolve(config);
    const base = {
      engine: 'blender',
      path: tool.path,
      source: tool.source,
      version: null,
      pythonVersion: null,
      backgroundOk: false,
      ok: false,
      reason: null,
    };
    if (!tool.found) {
      base.reason = 'blender executable not found (set BLENDER_PATH or edit config/studio.config.json)';
      return base;
    }
    const versionRes = await runProcess(tool.path, ['--version'], { timeoutMs: 30000 });
    const versionMatch = `${versionRes.stdout}\n${versionRes.stderr}`.match(/Blender\s+([0-9][^\s]*)/);
    base.version = versionMatch ? versionMatch[1] : null;
    const pyRes = await runProcess(
      tool.path,
      ['-b', '--factory-startup', '--python-expr', "import bpy,sys; print('BLENDER_PY_OK', bpy.app.version_string, sys.version.split()[0])"],
      { timeoutMs: 60000 }
    );
    const out = `${pyRes.stdout}\n${pyRes.stderr}`;
    const pyMatch = out.match(/BLENDER_PY_OK\s+([0-9.]+)\s+([0-9.]+)/);
    base.backgroundOk = pyRes.code === 0 && Boolean(pyMatch);
    base.pythonVersion = pyMatch ? pyMatch[2] : null;
    base.ok = Boolean(base.version && base.backgroundOk);
    if (!base.ok) base.reason = `background Python probe failed (exit ${pyRes.code})`;
    return base;
  }

  validate(scene, context = {}) {
    const errors = [];
    if (scene.engine !== 'blender') errors.push('scene.engine must be blender');
    if (!scene.source || !scene.source.toLowerCase().endsWith('.py')) errors.push('source must be a .py scene script');
    if (!Number.isInteger(scene.durationFrames) || scene.durationFrames <= 0) errors.push('durationFrames must be > 0');
    if (context.projectDir && scene.source && !fs.existsSync(path.resolve(context.projectDir, scene.source))) {
      errors.push(`source not found: ${scene.source}`);
    }
    const engine = scene.settings?.engine ?? 'BLENDER_EEVEE';
    if (!ALLOWED_ENGINES.includes(engine)) errors.push(`settings.engine must be one of ${ALLOWED_ENGINES.join(', ')}`);
    if (errors.length) throw new Error(`BlenderAdapter.validate: ${errors.join('; ')}`);
    return true;
  }

  effectiveSettings(scene, config = loadConfig()) {
    const defaults = config.defaults?.blender ?? {};
    return {
      chunkFrames: 300,
      crf: 16,
      preset: 'medium',
      engine: 'BLENDER_EEVEE',
      samples: 32,
      ...defaults,
      ...(scene.settings ?? {}),
    };
  }

  blendPath(projectDir, scene, settings) {
    if (settings.blendPath) {
      const abs = path.resolve(projectDir, settings.blendPath);
      if (!abs.startsWith(path.resolve(projectDir))) throw new Error('settings.blendPath must stay inside the project');
      return abs;
    }
    return path.join(projectDir, 'source', 'blender', 'generated', `${scene.id}.blend`);
  }

  buildArgs(projectDir, scene, settings, manifest, blendPath) {
    const fmt = manifest.format;
    return [
      '--',
      '--prepare-only',
      '--blend-out',
      blendPath,
      '--width',
      String(fmt.width),
      '--height',
      String(fmt.height),
      '--fps',
      String(fmt.fps),
      '--duration-frames',
      String(scene.durationFrames),
      '--scene-id',
      scene.id,
      '--project-dir',
      projectDir,
      '--settings-json',
      JSON.stringify(settings),
    ];
  }

  /** Build the procedural scene with Blender's Python API and save a .blend project. */
  async generate(projectDir, scene, context = {}) {
    const { config = loadConfig(), manifest, onLog = () => {} } = context;
    const health = await this.health(config);
    if (!health.ok) throw new EngineUnavailableError('blender', health.reason || 'not installed');
    this.validate(scene, { projectDir });
    const settings = this.effectiveSettings(scene, config);
    const sourceAbs = path.resolve(projectDir, scene.source);
    const blend = this.blendPath(projectDir, scene, settings);
    ensureDir(path.dirname(blend));
    const args = ['-b', '--factory-startup', '--python', sourceAbs, ...this.buildArgs(projectDir, scene, settings, manifest, blend)];
    const res = await runProcess(health.path, args, {
      cwd: projectDir,
      env: { STUDIO_BLENDER_LIB: LIB_DIR, STUDIO_ROOT: ROOT },
      timeoutMs: 180000,
    });
    if (res.code !== 0 || !fs.existsSync(blend)) {
      throw new Error(`Blender scene generation failed (exit ${res.code}): ${(res.stderr || res.stdout).slice(-1500)}`);
    }
    onLog(`Blender project generated: ${path.relative(ROOT, blend)}`);
    return { blendPath: blend, settings, healthPath: health.path };
  }

  async prepare(projectDir, scene, context = {}) {
    const config = context.config ?? loadConfig();
    const workingDir = path.join(projectDir, 'renders', 'chunks', scene.id, 'blender');
    ensureDir(path.join(workingDir, 'frames'));
    ensureDir(path.join(projectDir, 'renders', 'scenes'));
    return { workingDir, settings: this.effectiveSettings(scene, config) };
  }

  async render(projectDir, scene, context = {}) {
    const { config = loadConfig(), manifest, onProgress = () => {}, onLog = () => {} } = context;
    const fmt = manifest.format;
    const settings = this.effectiveSettings(scene, config);
    const prep = await this.prepare(projectDir, scene, { ...context, config });
    const existingBlend = this.blendPath(projectDir, scene, settings);
    let blend;
    let healthPath;
    if (fs.existsSync(existingBlend)) {
      // The pipeline calls generate() right before render(); direct render() calls build the .blend if missing.
      blend = existingBlend;
      healthPath = this.resolve(config).path;
    } else {
      const generated = await this.generate(projectDir, scene, { ...context, config });
      blend = generated.blendPath;
      healthPath = generated.healthPath;
    }
    const framesDir = path.join(prep.workingDir, 'frames');
    const total = scene.durationFrames;
    const digits = Math.max(4, String(total).length);
    const frameFile = (n) => path.join(framesDir, `frame_${String(n).padStart(digits, '0')}.png`);
    const prefix = path.join(framesDir, `frame_${'#'.repeat(digits)}`);

    const chunkSize = Math.max(1, Number(settings.chunkFrames) || total);
    const chunks = [];
    for (let start = 1; start <= total; start += chunkSize) {
      const end = Math.min(total, start + chunkSize - 1);
      chunks.push({ start, end, count: end - start + 1 });
    }

    let done = 0;
    for (const chunk of chunks) {
      const marker = path.join(prep.workingDir, `chunk_${String(chunk.start).padStart(6, '0')}_${String(chunk.end).padStart(6, '0')}.done.json`);
      const framesOk = () => {
        for (let f = chunk.start; f <= chunk.end; f += 1) {
          const file = frameFile(f);
          if (!fs.existsSync(file) || fs.statSync(file).size === 0) return false;
        }
        return true;
      };
      const markerData = fs.existsSync(marker) ? readJson(marker, null) : null;
      const markerMatches = markerData && (!context.runKey || markerData.renderKey === context.runKey);
      if (markerMatches && framesOk()) {
        done += chunk.count;
        onProgress(done);
        continue;
      }
      fs.rmSync(marker, { force: true });
      let lastFrame = chunk.start - 1;
      const res = await runProcess(
        healthPath,
        ['-b', blend, '-noaudio', '-o', prefix, '-s', String(chunk.start), '-e', String(chunk.end), '-a'],
        {
          cwd: projectDir,
          timeoutMs: Number(settings.timeoutMs) || 6 * 3600 * 1000,
          onLine: (line) => {
            const m = line.match(/Fra:(\d+)/);
            if (m) {
              const f = Math.min(chunk.end, Number(m[1]));
              if (f > lastFrame) {
                lastFrame = f;
                const localDone = done + (f - chunk.start + 1) - 1;
                onProgress(Math.min(total, localDone));
              }
            }
          },
        }
      );
      if (res.code !== 0 || !framesOk()) {
        const missing = [];
        for (let f = chunk.start; f <= chunk.end; f += 1) if (!fs.existsSync(frameFile(f))) missing.push(f);
        throw new Error(
          `Blender render failed at frames ${chunk.start}-${chunk.end} (exit ${res.code}; missing ${missing.length} frames): ${(res.stderr || res.stdout).slice(-1200)}`
        );
      }
      writeJsonAtomic(marker, { start: chunk.start, end: chunk.end, count: chunk.count, renderKey: context.runKey ?? null, createdAt: new Date().toISOString() });
      done += chunk.count;
      onProgress(Math.min(total, done));
    }

    const clipPath = path.join(projectDir, 'renders', 'scenes', `${scene.id}.mp4`);
    ensureDir(path.dirname(clipPath));
    const pattern = path.join(framesDir, `frame_%0${digits}d.png`);
    await encodeImageSequence({
      inputPattern: pattern,
      startNumber: 1,
      frames: total,
      fps: fmt.fps,
      outPath: clipPath,
      crf: Number(settings.crf) || 16,
      preset: settings.preset || 'medium',
      config,
    });
    onProgress(total);
    return { clipPath, blendPath: blend, chunks: chunks.length, settings };
  }

  async preview(projectDir, scene, context = {}) {
    const { config = loadConfig(), manifest, timeSeconds = scene.durationFrames / (2 * manifest.format.fps), output } = context;
    const clipPath = path.join(projectDir, 'renders', 'scenes', `${scene.id}.mp4`);
    if (!fs.existsSync(clipPath)) throw new Error(`Preview needs a rendered scene clip: ${clipPath}`);
    const out = output || path.join(projectDir, 'previews', `${scene.id}.png`);
    return extractFrame(clipPath, timeSeconds, out, config);
  }

  async cleanup(projectDir, scene, context = {}) {
    const { removeChunks = false, removeClip = false } = context;
    if (removeChunks) {
      fs.rmSync(path.join(projectDir, 'renders', 'chunks', scene.id), { recursive: true, force: true });
    }
    if (removeClip) {
      fs.rmSync(path.join(projectDir, 'renders', 'scenes', `${scene.id}.mp4`), { force: true });
      fs.rmSync(path.join(projectDir, 'renders', 'scenes', `${scene.id}.json`), { force: true });
    }
  }
}
