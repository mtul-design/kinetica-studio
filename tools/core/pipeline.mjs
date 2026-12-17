// Kinetica Studio orchestrator: plan -> render scenes independently (resumable) -> assemble -> QA -> correct.
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  TOOLS_DIR,
  ensureDir,
  hashFiles,
  listFilesRecursive,
  loadConfig,
  readJson,
  sha256,
  writeJsonAtomic,
} from './tools.mjs';
import { loadManifest, sceneTimeline, sceneAtTime, totalFrames } from './motion_spec/index.mjs';
import { JobStore } from './job.mjs';
import { getAdapter } from '../engines/index.mjs';
import { concatClips, muxAudio, probe } from '../engines/ffmpeg.mjs';
import { qaOptions, runQA } from '../quality/qa.mjs';

const REMOTION_SOURCE_RE = /\.(tsx?|jsx?|json|css|html|svg)$/i;

export function sceneClipPath(projectDir, scene) {
  return path.join(projectDir, 'renders', 'scenes', `${scene.id}.mp4`);
}

export function sceneMarkerPath(projectDir, scene) {
  return path.join(projectDir, 'renders', 'scenes', `${scene.id}.json`);
}

/** Content signature of a scene: changes in source, settings or format invalidate the cache automatically. */
export function sceneSignature(projectDir, manifest, scene, config = loadConfig()) {
  const adapter = getAdapter(scene.engine);
  const settings = typeof adapter.effectiveSettings === 'function' ? adapter.effectiveSettings(scene, config) : scene.settings ?? {};
  let files = [];
  if (scene.engine === 'remotion') {
    const entryDir = path.dirname(path.resolve(projectDir, scene.entry));
    files = listFilesRecursive(entryDir, (f) => REMOTION_SOURCE_RE.test(f));
    for (const extra of [path.join(TOOLS_DIR, 'remotion.config.ts'), path.join(TOOLS_DIR, 'package.json'), path.join(TOOLS_DIR, 'engines', 'remotion.mjs'), path.join(TOOLS_DIR, 'engines', 'ffmpeg.mjs')]) {
      if (fs.existsSync(extra)) files.push(extra);
    }
  } else if (scene.engine === 'blender') {
    files = [
      path.resolve(projectDir, scene.source),
      path.join(TOOLS_DIR, 'engines', 'blender', 'templates', 'scene_base.py'),
      path.join(TOOLS_DIR, 'engines', 'blender.mjs'),
      path.join(TOOLS_DIR, 'engines', 'ffmpeg.mjs'),
    ];
  }
  const payload = {
    engine: scene.engine,
    durationFrames: scene.durationFrames,
    startFrame: scene.startFrame ?? 0,
    format: manifest.format,
    settings,
    files: hashFiles(files),
  };
  return sha256(JSON.stringify(payload));
}

export async function validateClip(clipPath, scene, manifest, config = loadConfig()) {
  const errors = [];
  const fmt = manifest.format;
  const p = await probe(clipPath, config);
  if (!p.ok) {
    return { ok: false, errors: [`clip unreadable: ${p.error}`], probe: null };
  }
  if (p.width !== fmt.width || p.height !== fmt.height) errors.push(`resolution ${p.width}x${p.height} != ${fmt.width}x${fmt.height}`);
  const effFps = p.effectiveFps ?? p.fps;
  if (effFps === null || Math.abs(effFps - fmt.fps) > 0.05) errors.push(`fps ${effFps === null ? '?' : effFps.toFixed(3)} != ${fmt.fps}`);
  const expected = scene.durationFrames / fmt.fps;
  const tol = Math.max(0.15, 2 / fmt.fps);
  if (Math.abs(p.duration - expected) > tol) errors.push(`duration ${p.duration.toFixed(3)}s != ${expected.toFixed(3)}s (±${tol.toFixed(3)})`);
  if (p.nbFrames !== null && Math.abs(p.nbFrames - scene.durationFrames) > 1) {
    errors.push(`frame count ${p.nbFrames} != ${scene.durationFrames}`);
  }
  if (!/h264/.test(p.codec || '')) errors.push(`codec ${p.codec} is not h264`);
  if (p.pixFmt !== 'yuv420p') errors.push(`pixel format ${p.pixFmt} is not yuv420p`);
  return {
    ok: errors.length === 0,
    errors,
    probe: { duration: p.duration, width: p.width, height: p.height, fps: p.fps, effectiveFps: effFps, codec: p.codec, pixFmt: p.pixFmt, nbFrames: p.nbFrames, sizeBytes: p.sizeBytes },
  };
}

export function checkSceneCache(projectDir, manifest, scene, config = loadConfig()) {
  const markerPath = sceneMarkerPath(projectDir, scene);
  const marker = readJson(markerPath, null);
  if (!marker) return { valid: false, reason: 'no marker' };
  const signature = sceneSignature(projectDir, manifest, scene, config);
  if (marker.signature !== signature) return { valid: false, reason: 'source/settings changed', marker, signature };
  const clip = sceneClipPath(projectDir, scene);
  if (!fs.existsSync(clip)) return { valid: false, reason: 'clip missing', marker, signature };
  return { valid: true, marker, signature, clip, markerPath };
}

/**
 * Run (or resume) a production manifest.
 * Completed scenes with matching signatures are reused; failed or missing scenes are rendered;
 * assembly and QA run when every scene clip is valid.
 */
export async function runProject(projectInput, opts = {}) {
  const config = opts.config ?? loadConfig();
  let projectDir;
  if (opts.projectDir) {
    projectDir = path.resolve(opts.projectDir);
  } else if (projectInput && fs.existsSync(path.join(path.resolve(process.cwd(), projectInput), 'manifest.json'))) {
    projectDir = path.resolve(process.cwd(), projectInput);
  } else if (projectInput && path.isAbsolute(projectInput)) {
    projectDir = projectInput;
  } else {
    projectDir = path.join(ROOT, 'projects', projectInput);
  }
  if (!fs.existsSync(projectDir)) throw new Error(`Project directory not found: ${projectDir}`);
  const projectKey = path.basename(projectDir);
  const manifest = opts.manifest ?? loadManifest(projectDir, { expectedId: projectKey });
  const qaOpts = qaOptions(manifest, config);
  const expectedDuration = totalFrames(manifest) / manifest.format.fps;

  let jobStore;
  if (opts.jobStore) {
    jobStore = opts.jobStore;
  } else if (opts.jobId) {
    jobStore = JobStore.open(projectDir, opts.jobId);
  } else {
    jobStore = JobStore.create(projectDir, {
      manifest,
      options: { scenes: opts.scenes ?? null, force: Boolean(opts.force), assemble: opts.assemble !== false },
    });
  }
  const logDir = path.join(projectDir, 'logs');
  ensureDir(logDir);
  const logFile = path.join(logDir, `${jobStore.job.id}.log`);
  const log = (msg) => {
    const line = `[${new Date().toISOString().slice(11, 19)}] ${msg}`;
    try {
      fs.appendFileSync(logFile, line + '\n', 'utf8');
    } catch {}
    console.log(line);
  };
  const emit = (type, message, extra = {}) => {
    jobStore.event(type, message, extra);
    try {
      fs.appendFileSync(logFile, `${new Date().toISOString()} [event:${type}] ${message}\n`, 'utf8');
    } catch {}
  };

  const selected = Array.isArray(opts.scenes) && opts.scenes.length ? opts.scenes : null;
  if (selected) {
    const unknown = selected.filter((id) => !manifest.scenes.some((s) => s.id === id));
    if (unknown.length) throw new Error(`Unknown scene id(s): ${unknown.join(', ')}`);
  }
  const workScenes = selected ? manifest.scenes.filter((s) => selected.includes(s.id)) : manifest.scenes;
  const forceAll = Boolean(opts.force);
  const forceScenes = new Set(opts.forceScenes ?? []);
  const maxAttemptsDefault = opts.maxAttempts ?? manifest.maxSceneAttempts ?? config.defaults?.maxSceneAttempts ?? 2;
  const decisions = [];

  jobStore.job.status = 'running';
  jobStore.job.startedAt = new Date().toISOString();
  jobStore.job.options = { ...jobStore.job.options, scenes: selected, force: forceAll };
  jobStore.save(true);
  emit('job.start', `Project ${manifest.id}: ${workScenes.length} scene(s), ${totalFrames({ scenes: workScenes })} frames @ ${manifest.format.fps}fps, ${manifest.format.width}x${manifest.format.height}`);

  const sceneState = (id) => jobStore.job.scenes[id];

  async function renderSingleScene(scene, phaseLabel = 'render') {
    const adapter = getAdapter(scene.engine);
    const state = sceneState(scene.id);
    const limit = scene.retries !== undefined ? scene.retries + 1 : maxAttemptsDefault;
    const runKey = sceneSignature(projectDir, manifest, scene, config);
    let lastError = null;
    for (let localAttempt = 1; localAttempt <= limit; localAttempt += 1) {
      state.attempts += 1;
      state.status = 'running';
      state.error = null;
      state.framesDone = 0;
      if (!state.startedAt) state.startedAt = new Date().toISOString();
      jobStore.setCurrent(scene.id, `${phaseLabel}:attempt-${localAttempt}`);
      jobStore.save(true);
      emit('scene.start', `[${scene.engine}] ${scene.id} — attempt ${localAttempt}/${limit} (${scene.durationFrames} frames)`);
      try {
        adapter.validate(scene, { projectDir, manifest, config });
        await adapter.prepare(projectDir, scene, { config, manifest, projectDir, force: forceAll });
        await adapter.generate(projectDir, scene, {
          config,
          manifest,
          projectDir,
          force: forceAll,
          onLog: (m) => log(`  ${scene.id}: ${m}`),
        });
        const result = await adapter.render(projectDir, scene, {
          config,
          manifest,
          projectDir,
          force: forceAll,
          runKey,
          onLog: (m) => {
            if (String(m).trim()) log(`  ${scene.id}: ${m}`);
          },
          onProgress: (localFrames) => {
            state.framesDone = Math.max(0, Math.min(scene.durationFrames, Math.round(localFrames)));
            jobStore.recomputeProgress({ scenes: workScenes });
          },
        });
        const clip = result?.clipPath ?? sceneClipPath(projectDir, scene);
        jobStore.setCurrent(scene.id, `${phaseLabel}:validate`);
        const validation = await validateClip(clip, scene, manifest, config);
        if (!validation.ok) {
          throw new Error(`clip validation failed: ${validation.errors.join('; ')}`);
        }
        const signature = runKey;
        const relClip = path.relative(projectDir, clip).replace(/\\/g, '/');
        writeJsonAtomic(sceneMarkerPath(projectDir, scene), {
          sceneId: scene.id,
          engine: scene.engine,
          signature,
          clip: relClip,
          renderedAt: new Date().toISOString(),
          probe: validation.probe,
          settings: typeof adapter.effectiveSettings === 'function' ? adapter.effectiveSettings(scene, config) : scene.settings,
        });
        state.status = 'succeeded';
        state.cached = false;
        state.framesDone = scene.durationFrames;
        state.clip = relClip;
        state.error = null;
        state.finishedAt = new Date().toISOString();
        state.qa = validation.probe;
        jobStore.recomputeProgress({ scenes: workScenes });
        jobStore.save(true);
        emit('scene.done', `${scene.id} rendered and validated (${validation.probe.duration.toFixed(2)}s, ${Math.round(validation.probe.sizeBytes / 1024)} KiB)`);
        return { ok: true };
      } catch (err) {
        lastError = err;
        state.error = err.message;
        emit('scene.error', `${scene.id} attempt ${localAttempt}/${limit} failed: ${err.message}`, { sceneId: scene.id });
        if (localAttempt < limit) emit('scene.retry', `${scene.id}: retrying (chunks and intermediate frames preserved)`);
      }
    }
    state.status = 'failed';
    state.finishedAt = new Date().toISOString();
    jobStore.save(true);
    return { ok: false, error: lastError?.message || 'unknown error' };
  }

  async function ensureAssemblyAndQa() {
    // Verify every manifest scene has a valid clip (cached or freshly rendered).
    for (const scene of manifest.scenes) {
      const cache = checkSceneCache(projectDir, manifest, scene, config);
      if (!cache.valid) throw new Error(`Scene ${scene.id} has no valid clip: ${cache.reason}`);
      const v = await validateClip(cache.clip, scene, manifest, config);
      if (!v.ok) throw new Error(`Scene ${scene.id} clip invalid: ${v.errors.join('; ')}`);
    }
    const assemblyDir = path.join(projectDir, 'renders', '_assembly');
    ensureDir(assemblyDir);
    const clipPaths = manifest.scenes.map((s) => sceneClipPath(projectDir, s));
    const durations = {};
    for (const s of manifest.scenes) durations[sceneClipPath(projectDir, s)] = s.durationFrames / manifest.format.fps;
    jobStore.setCurrent(null, 'assemble');
    emit('assembly.start', `Assembling ${clipPaths.length} scene clip(s) with FFmpeg`);
    const videoOnly = path.join(assemblyDir, 'video.mp4');
    const concatRes = await concatClips(clipPaths, videoOnly, {
      config,
      ...(config.defaults?.assembly ?? {}),
      width: manifest.format.width,
      height: manifest.format.height,
      fps: manifest.format.fps,
      durations,
      allowReencodeFallback: true,
    });
    emit('assembly.concat', `Concatenation mode: ${concatRes.mode}${concatRes.fallbackReason ? ` (${concatRes.fallbackReason})` : ''}`);
    let finalSource = videoOnly;
    if (manifest.audio) {
      const muxed = path.join(assemblyDir, 'final.mp4');
      await muxAudio({
        videoPath: videoOnly,
        audioPath: path.resolve(projectDir, manifest.audio.file),
        outPath: muxed,
        durationSeconds: expectedDuration,
        volume: manifest.audio.volume ?? 1,
        loop: manifest.audio.loop ?? false,
        fadeOutSeconds: manifest.audio.fadeOutSeconds ?? 0,
        config,
      });
      finalSource = muxed;
      emit('assembly.audio', `Audio muxed: ${manifest.audio.file}`);
    }
    const outputAbs = path.resolve(projectDir, manifest.output);
    ensureDir(path.dirname(outputAbs));
    const tmpOut = `${outputAbs}.tmp-${process.pid}`;
    fs.copyFileSync(finalSource, tmpOut);
    fs.renameSync(tmpOut, outputAbs);
    jobStore.job.output = path.relative(projectDir, outputAbs).replace(/\\/g, '/');
    jobStore.save(true);
    emit('assembly.done', `Output: ${jobStore.job.output}`);

    jobStore.setCurrent(null, 'qa');
    emit('qa.start', 'Running technical + sampled frame QA');
    const qa = await runQA({
      projectDir,
      manifest,
      videoPath: outputAbs,
      config,
      onLog: (m) => {
        log(`  ${m}`);
      },
    });
    jobStore.job.qaReport = qa.reportJson;
    jobStore.save(true);
    emit('qa.result', `QA ${qa.ok ? 'passed' : 'failed'} — report: ${qa.reportJson}`, { qaOk: qa.ok });
    return { qa, outputAbs };
  }

  try {
    // ---- 1. render / reuse scenes independently
    for (const scene of workScenes) {
      const state = sceneState(scene.id);
      const cache = checkSceneCache(projectDir, manifest, scene, config);
      if (!forceAll && !forceScenes.has(scene.id) && cache.valid) {
        const v = await validateClip(cache.clip, scene, manifest, config);
        if (v.ok) {
          state.status = 'succeeded';
          state.cached = true;
          state.framesDone = scene.durationFrames;
          state.clip = path.relative(projectDir, cache.clip).replace(/\\/g, '/');
          state.error = null;
          state.finishedAt = new Date().toISOString();
          state.qa = v.probe;
          jobStore.recomputeProgress({ scenes: workScenes });
          emit('scene.cached', `${scene.id} — cached clip reused (source and settings unchanged)`);
          continue;
        }
        emit('scene.cache-invalid', `${scene.id} cached clip failed validation: ${v.errors.join('; ')}`);
      }
      const res = await renderSingleScene(scene);
      if (!res.ok) {
        // Continue rendering the remaining independent scenes so one failure doesn't waste the run.
        continue;
      }
    }

    const failed = workScenes.filter((s) => sceneState(s.id).status === 'failed');
    if (failed.length) {
      const msg = `Scene(s) failed: ${failed.map((s) => `${s.id} (${sceneState(s.id).error})`).join('; ')}`;
      jobStore.job.status = 'failed';
      jobStore.job.error = msg;
      jobStore.job.finishedAt = new Date().toISOString();
      jobStore.job.current = null;
      jobStore.save(true);
      emit('job.failed', msg);
      return jobStore.job;
    }

    // ---- 2. assembly + QA + supervisor correction loop
    const allScenesCachedOrRendered = manifest.scenes.every((s) => {
      const c = checkSceneCache(projectDir, manifest, s, config);
      return c.valid;
    });
    if (selected && !allScenesCachedOrRendered) {
      jobStore.job.status = 'succeeded';
      jobStore.job.finishedAt = new Date().toISOString();
      jobStore.job.current = null;
      jobStore.save(true);
      emit('assembly.skipped', 'Selected scene(s) rendered; run a full render to assemble the final video');
      return jobStore.job;
    }

    let corrections = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      let assembled;
      try {
        assembled = await ensureAssemblyAndQa();
      } catch (err) {
        emit('assembly.error', err.message);
        if (corrections < (qaOpts.maxCorrections ?? 1)) {
          corrections += 1;
          decisions.push({ at: new Date().toISOString(), action: 'reassemble', reason: err.message });
          emit('supervisor.correct', `Reassembling after assembly error (correction ${corrections}/${qaOpts.maxCorrections})`);
          continue;
        }
        jobStore.job.status = 'failed';
        jobStore.job.error = `Assembly/QA error: ${err.message}`;
        jobStore.job.finishedAt = new Date().toISOString();
        jobStore.job.current = null;
        jobStore.save(true);
        emit('job.failed', jobStore.job.error);
        return jobStore.job;
      }
      const { qa } = assembled;
      if (qa.ok) {
        jobStore.job.status = 'succeeded';
        jobStore.job.error = null;
        jobStore.job.finishedAt = new Date().toISOString();
        jobStore.job.current = null;
        jobStore.job.completedFrames = jobStore.job.totalFrames;
        jobStore.job.progress = 1;
        jobStore.save(true);
        emit('job.succeeded', `Done — ${jobStore.job.output} (${manifest.format.width}x${manifest.format.height} @${manifest.format.fps}fps, ${expectedDuration.toFixed(2)}s)`);
        break;
      }
      if (corrections >= (qaOpts.maxCorrections ?? 1)) {
        jobStore.job.status = 'failed';
        jobStore.job.error = `QA failed: ${qa.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; ')}`;
        jobStore.job.finishedAt = new Date().toISOString();
        jobStore.job.current = null;
        jobStore.save(true);
        emit('job.failed', jobStore.job.error);
        break;
      }
      corrections += 1;
      const offendingScenes = [...new Set(qa.issues.filter((i) => i.code === 'blank_frame' && i.sceneId).map((i) => i.sceneId))];
      if (offendingScenes.length) {
        decisions.push({ at: new Date().toISOString(), action: 'rerender_scenes', scenes: offendingScenes, reason: 'QA reported blank sampled frames', qaReport: qa.reportJson });
        emit('supervisor.correct', `Rerendering scene(s) ${offendingScenes.join(', ')} after QA failure (correction ${corrections}/${qaOpts.maxCorrections})`);
        let retryFailed = false;
        for (const sceneId of offendingScenes) {
          const scene = manifest.scenes.find((s) => s.id === sceneId);
          if (!scene) continue;
          const adapter = getAdapter(scene.engine);
          await adapter.cleanup(projectDir, scene, { removeChunks: true, removeClip: true });
          fs.rmSync(sceneMarkerPath(projectDir, scene), { force: true });
          const res = await renderSingleScene(scene, 'correction');
          if (!res.ok) {
            retryFailed = true;
            jobStore.job.status = 'failed';
            jobStore.job.error = `Correction failed for scene ${sceneId}: ${sceneState(sceneId).error}`;
            jobStore.job.finishedAt = new Date().toISOString();
            jobStore.save(true);
            emit('job.failed', jobStore.job.error);
            break;
          }
        }
        if (retryFailed) break;
        continue;
      }
      decisions.push({ at: new Date().toISOString(), action: 'reassemble', reason: 'QA failed without scene attribution', qaReport: qa.reportJson });
      emit('supervisor.correct', `Reassembling after QA failure (correction ${corrections}/${qaOpts.maxCorrections})`);
    }
  } catch (err) {
    jobStore.job.status = 'failed';
    jobStore.job.error = err.message;
    jobStore.job.finishedAt = new Date().toISOString();
    jobStore.job.current = null;
    jobStore.save(true);
    emit('job.failed', err.stack || err.message);
  }

  if (decisions.length) {
    writeJsonAtomic(path.join(projectDir, 'qa_reports', 'supervisor_decisions.json'), decisions);
    jobStore.job.decisions = decisions;
    jobStore.save(true);
  }
  return jobStore.job;
}
