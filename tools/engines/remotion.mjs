// Remotion engine adapter: renders arbitrary-length compositions in resumable frame chunks.
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, selectComposition } from '@remotion/renderer';
import { MotionEngineAdapter, EngineUnavailableError } from './base.mjs';
import { ROOT, TOOLS_DIR, ensureDir, hashFiles, listFilesRecursive, loadConfig, readJson, resolvePublicDir, writeJsonAtomic } from '../core/tools.mjs';
import { concatClips, extractFrame, probe } from './ffmpeg.mjs';

const REMOTION_ENTRY_EXT = /\.(tsx?|jsx?|json|css|html)$/i;

function readRemotionVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(TOOLS_DIR, 'node_modules', 'remotion', 'package.json'), 'utf8')).version;
  } catch {
    return null;
  }
}

export class RemotionAdapter extends MotionEngineAdapter {
  constructor() {
    super('remotion');
  }

  async health(config = loadConfig()) {
    const version = readRemotionVersion();
    let rendererVersion = null;
    try {
      rendererVersion = JSON.parse(
        fs.readFileSync(path.join(TOOLS_DIR, 'node_modules', '@remotion', 'renderer', 'package.json'), 'utf8')
      ).version;
    } catch {}
    return {
      engine: 'remotion',
      ok: Boolean(version && rendererVersion),
      version,
      rendererVersion,
      node: process.version,
      reason: version ? null : 'remotion package not found in node_modules',
    };
  }

  validate(scene, context = {}) {
    const errors = [];
    if (scene.engine !== 'remotion') errors.push('scene.engine must be remotion');
    if (!scene.entry) errors.push('entry is required');
    if (!scene.composition) errors.push('composition is required');
    if (!Number.isInteger(scene.durationFrames) || scene.durationFrames <= 0) errors.push('durationFrames must be > 0');
    if (context.projectDir && scene.entry && !fs.existsSync(path.resolve(context.projectDir, scene.entry))) {
      errors.push(`entry not found: ${scene.entry}`);
    }
    if (errors.length) throw new Error(`RemotionAdapter.validate: ${errors.join('; ')}`);
    return true;
  }

  /** No source generation needed: Remotion compositions are code. Bundling happens in render(). */
  async generate() {
    return null;
  }

  async prepare(projectDir, scene, context = {}) {
    const entryAbs = path.resolve(projectDir, scene.entry);
    if (!fs.existsSync(entryAbs)) throw new Error(`Remotion entry not found: ${entryAbs}`);
    const workingDir = path.join(projectDir, 'renders', 'chunks', scene.id, 'remotion');
    ensureDir(workingDir);
    return { entryAbs, workingDir, settings: this.effectiveSettings(scene, context.config) };
  }

  effectiveSettings(scene, config = loadConfig()) {
    const defaults = config.defaults?.remotion ?? {};
    return {
      chunkFrames: 600,
      crf: 18,
      concurrency: 4,
      gl: 'angle',
      imageFormat: 'jpeg',
      jpegQuality: 90,
      ...defaults,
      ...(scene.settings ?? {}),
    };
  }

  async ensureBundle(entryAbs, bundleDir, cacheKey, publicDir) {
    const marker = path.join(bundleDir, '.bundle-ok.json');
    if (fs.existsSync(marker)) {
      const info = readJson(marker, null);
      if (info?.key === cacheKey && info?.publicDir === publicDir && fs.existsSync(path.join(bundleDir, 'index.html'))) {
        return bundleDir;
      }
    }
    fs.rmSync(bundleDir, { recursive: true, force: true });
    ensureDir(bundleDir);
    await bundle({
      entryPoint: entryAbs,
      outDir: bundleDir,
      publicDir,
      enableCaching: false,
      onProgress: () => {},
    });
    writeJsonAtomic(marker, { key: cacheKey, publicDir, createdAt: new Date().toISOString() });
    return bundleDir;
  }

  async render(projectDir, scene, context = {}) {
    const { config = loadConfig(), manifest, onProgress = () => {}, onLog = () => {} } = context;
    this.validate(scene, { projectDir });
    const health = await this.health(config);
    if (!health.ok) throw new EngineUnavailableError('remotion', health.reason || 'not installed');
    const settings = this.effectiveSettings(scene, config);
    const fmt = manifest.format;
    const prep = await this.prepare(projectDir, scene, { ...context, config });
    const entryDir = path.dirname(prep.entryAbs);
    const sourceFiles = listFilesRecursive(entryDir, (f) => REMOTION_ENTRY_EXT.test(f));
    const sourceHash = hashFiles(sourceFiles);
    const bundleDir = path.join(TOOLS_DIR, 'cache', 'studio-bundles', manifest.id, sourceHash.slice(0, 16));
    const serveUrl = await this.ensureBundle(prep.entryAbs, bundleDir, sourceHash, resolvePublicDir(projectDir));

    const chunkSize = Math.max(1, Number(settings.chunkFrames) || scene.durationFrames);
    const chunks = [];
    for (let localStart = 0; localStart < scene.durationFrames; localStart += chunkSize) {
      const localEnd = Math.min(scene.durationFrames - 1, localStart + chunkSize - 1);
      chunks.push({ localStart, localEnd, count: localEnd - localStart + 1 });
    }

    const chunkDir = prep.workingDir;
    const chunkFiles = [];
    const pending = [];
    for (const chunk of chunks) {
      const file = path.join(chunkDir, `chunk_${String(chunk.localStart).padStart(6, '0')}_${String(chunk.localEnd).padStart(6, '0')}.mp4`);
      const marker = `${file}.done.json`;
      chunkFiles.push(file);
      let cached = false;
      if (fs.existsSync(file) && fs.existsSync(marker)) {
        const info = readJson(marker, null);
        const probeRes = await probe(file, config);
        const expectedSec = chunk.count / fmt.fps;
        if (
          info?.count === chunk.count &&
          (!context.runKey || info.renderKey === context.runKey) &&
          probeRes.ok &&
          Math.abs(probeRes.duration - expectedSec) <= Math.max(0.2, 1.5 / fmt.fps) &&
          probeRes.pixFmt === 'yuv420p'
        ) {
          cached = true;
        }
      }
      if (!cached) pending.push({ ...chunk, file, marker });
    }

    let doneFrames = pending.length === 0 ? scene.durationFrames : 0;
    if (pending.length) {
      const completedCounts = chunks
        .filter((c) => !pending.some((p) => p.localStart === c.localStart))
        .reduce((sum, c) => sum + c.count, 0);
      doneFrames = completedCounts;
      onProgress(doneFrames);

      // Remotion resolves its browser cache from cwd/package.json; run inside tools/ so nothing
      // lands in the workspace root (cache goes to tools/node_modules/.remotion).
      const prevCwd = process.cwd();
      process.chdir(TOOLS_DIR);
      let browser;
      try {
        browser = await openBrowser('chrome', {
          chromiumOptions: { headless: true, gl: settings.gl },
        });
      } catch (err) {
        process.chdir(prevCwd);
        throw err;
      }
      try {
        const composition = await selectComposition({
          serveUrl,
          id: scene.composition,
          inputProps: settings.inputProps ?? {},
          puppeteerInstance: browser,
        });
        if (scene.startFrame + scene.durationFrames > composition.durationInFrames) {
          throw new Error(
            `Composition "${scene.composition}" has ${composition.durationInFrames} frames, but scene "${scene.id}" needs ${scene.startFrame + scene.durationFrames} frames. Increase durationInFrames in the Remotion composition (no 15s/900-frame cap exists).`
          );
        }
        onLog(`Remotion composition ${scene.composition}: ${composition.width}x${composition.height} @${composition.fps}fps, ${composition.durationInFrames} frames`);

        for (const chunk of pending) {
          const globalStart = scene.startFrame + chunk.localStart;
          const globalEnd = scene.startFrame + chunk.localEnd;
          const tmp = `${chunk.file}.rendering.mp4`;
          let lastPct = -1;
          await renderMedia({
            composition,
            serveUrl,
            codec: 'h264',
            outputLocation: tmp,
            frameRange: [globalStart, globalEnd],
            inputProps: settings.inputProps ?? {},
            puppeteerInstance: browser,
            overwrite: true,
            muted: true,
            crf: Number(settings.crf) || 18,
            concurrency: settings.concurrency ?? 4,
            imageFormat: settings.imageFormat ?? 'jpeg',
            jpegQuality: Number(settings.jpegQuality) || 90,
            chromiumOptions: { gl: settings.gl },
            pixelFormat: 'yuv420p',
            colorSpace: 'bt709',
            logLevel: 'error',
            timeoutInMilliseconds: Number(settings.timeoutMs) || 120000,
            onProgress: ({ progress }) => {
              const pct = Math.floor((progress ?? 0) * 100);
              const local = chunk.localStart + Math.round((progress ?? 0) * chunk.count);
              onProgress(Math.min(scene.durationFrames, local));
              if (pct !== lastPct) {
                lastPct = pct;
                onLog(`  chunk ${chunk.localStart}-${chunk.localEnd}: ${pct}%`);
              }
            },
          });
          const probeRes = await probe(tmp, config);
          const expectedSec = chunk.count / fmt.fps;
          if (!probeRes.ok) throw new Error(`Remotion chunk probe failed: ${probeRes.error}`);
          if (Math.abs(probeRes.duration - expectedSec) > Math.max(0.25, 2 / fmt.fps)) {
            throw new Error(
              `Remotion chunk "${chunk.localStart}-${chunk.localEnd}" has duration ${probeRes.duration.toFixed(3)}s, expected ${expectedSec.toFixed(3)}s`
            );
          }
          fs.renameSync(tmp, chunk.file);
          writeJsonAtomic(chunk.marker, {
            count: chunk.count,
            globalStart,
            globalEnd,
            duration: probeRes.duration,
            renderKey: context.runKey ?? null,
            createdAt: new Date().toISOString(),
          });
          doneFrames += chunk.count;
          onProgress(Math.min(scene.durationFrames, doneFrames));
        }
      } finally {
        await browser.close({ silent: true });
        process.chdir(prevCwd);
      }
    }

    const clipPath = path.join(projectDir, 'renders', 'scenes', `${scene.id}.mp4`);
    ensureDir(path.dirname(clipPath));
    await concatClips(chunkFiles, clipPath, {
      config,
      crf: Number(settings.crf) || 18,
      preset: 'medium',
      width: fmt.width,
      height: fmt.height,
      fps: fmt.fps,
      allowReencodeFallback: true,
    });
    onProgress(scene.durationFrames);
    return { clipPath, chunks: chunks.length, settings };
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
