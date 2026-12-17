// Automated QA: technical probe + sampled-frame luma analysis + contact sheet + freeze heuristic.
// Visual/motion review by an agent/vision model stays advisory; objective checks here gate the export.
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  TOOLS_DIR,
  ensureDir,
  loadConfig,
  readJson,
  resolveTool,
  runProcess,
  timestampSlug,
  writeJsonAtomic,
} from '../core/tools.mjs';
import { sceneAtTime, sceneTimeline, totalFrames } from '../core/motion_spec/index.mjs';
import { extractFrame, makeContactSheet, probe, runFfmpeg } from '../engines/ffmpeg.mjs';

function round(n, d = 3) {
  const k = 10 ** d;
  return Math.round(n * k) / k;
}

export function sampleTimes(manifest, qaOpts = {}, durationSeconds = null) {
  const fps = manifest.format.fps;
  const dur = durationSeconds ?? totalFrames(manifest) / fps;
  const count = Math.max(3, Math.min(24, Math.round(qaOpts.sampleFrames ?? 10)));
  const times = new Set();
  for (let i = 0; i < count; i += 1) {
    const t = ((i + 0.5) / count) * dur;
    if (t > 0.02 && t < dur - 0.02) times.add(round(t, 2));
  }
  const timeline = sceneTimeline(manifest);
  for (const scene of timeline.slice(0, -1)) {
    for (const delta of [-0.12, 0.12]) {
      const t = scene.endSeconds + delta;
      if (t > 0.05 && t < dur - 0.05) times.add(round(t, 2));
    }
  }
  return [...times].sort((a, b) => a - b);
}

export function qaOptions(manifest, config = loadConfig()) {
  return {
    enabled: true,
    sampleFrames: 10,
    minStd: 2.0,
    maxCorrections: 1,
    freezeDetect: true,
    ...(config.defaults?.qa ?? {}),
    ...(manifest.qa ?? {}),
  };
}

function matchScene(manifest, t) {
  return sceneAtTime(manifest, t);
}

export async function runQA({ projectDir, manifest, videoPath, config = loadConfig(), label = null, onLog = () => {} }) {
  const qaOpts = qaOptions(manifest, config);
  const fmt = manifest.format;
  const expectedDuration = totalFrames(manifest) / fmt.fps;
  const issues = [];
  const technicalChecks = [];
  const warnings = [];
  const errors = [];

  const check = (name, ok, detail) => {
    technicalChecks.push({ name, ok: Boolean(ok), detail });
    if (!ok) errors.push(`${name}: ${detail}`);
    return ok;
  };

  const probeRes = await probe(videoPath, config);
  check('file exists', fs.existsSync(videoPath), videoPath);
  check('video stream readable', probeRes.ok, probeRes.ok ? `${probeRes.codec} ${probeRes.width}x${probeRes.height} @${round(probeRes.fps ?? 0, 3)}fps` : probeRes.error);
  if (probeRes.ok) {
    check('resolution', probeRes.width === fmt.width && probeRes.height === fmt.height, `expected ${fmt.width}x${fmt.height}, got ${probeRes.width}x${probeRes.height}`);
    const effFps = probeRes.effectiveFps ?? probeRes.fps;
    check('fps', effFps !== null && Math.abs(effFps - fmt.fps) <= 0.05, `expected ${fmt.fps}, got ${effFps === null ? '?' : round(effFps, 3)}`);
    const tol = Math.max(0.2, 2.5 / fmt.fps);
    check('duration', Math.abs(probeRes.duration - expectedDuration) <= tol, `expected ${round(expectedDuration)}s (${totalFrames(manifest)} frames), got ${round(probeRes.duration)}s (tolerance ±${round(tol)}s)`);
    if (probeRes.nbFrames !== null) {
      const expectedFrames = totalFrames(manifest);
      check('frame count', Math.abs(probeRes.nbFrames - expectedFrames) <= 1, `expected ${expectedFrames}, got ${probeRes.nbFrames}`);
    }
    check('codec h264', /h264/.test(probeRes.codec || ''), `${probeRes.codec}`);
    check('pixel format yuv420p', probeRes.pixFmt === 'yuv420p', `${probeRes.pixFmt}`);
    if (manifest.audio) {
      check('audio track present', probeRes.hasAudio, probeRes.hasAudio ? `${probeRes.audioCodec} ${probeRes.audioSampleRate}Hz ${probeRes.audioChannels}ch` : 'manifest declares audio but stream is missing');
    } else if (probeRes.hasAudio) {
      warnings.push('video has an audio stream although manifest.audio is not set');
    }
  }

  // ---- sampled frame analysis + contact sheet
  const times = sampleTimes(manifest, qaOpts, probeRes.ok ? probeRes.duration : expectedDuration);
  const framesDir = path.join(projectDir, 'renders', 'qa_frames', label || manifest.id);
  fs.rmSync(framesDir, { recursive: true, force: true });
  ensureDir(framesDir);
  const extracted = [];
  if (probeRes.ok) {
    for (let i = 0; i < times.length; i += 1) {
      const t = times[i];
      const file = path.join(framesDir, `f${String(i).padStart(2, '0')}_t${t.toFixed(2).replace('.', '_')}.png`);
      try {
        await extractFrame(videoPath, t, file, config);
        extracted.push({ index: i, time: t, file, sceneId: matchScene(manifest, t)?.id ?? null });
      } catch (err) {
        issues.push({ severity: 'error', code: 'frame_extract_failed', message: `t=${t}s: ${err.message}`, sceneId: matchScene(manifest, t)?.id ?? null });
      }
    }
  }

  let frameAnalysis = { ok: false, frames: [], error: null, minStd: qaOpts.minStd ?? 2.0 };
  const python = resolveTool('python', config);
  if (extracted.length) {
    if (!python.found) {
      frameAnalysis.error = 'python not found (needed for frame statistics)';
    } else {
      const script = path.join(TOOLS_DIR, 'quality', 'analyze_frames.py');
      const res = await runProcess(
        python.path,
        [script, '--min-std', String(frameAnalysis.minStd), ...extracted.map((e) => e.file)],
        { timeoutMs: 120000 }
      );
      const lastLine = res.stdout.trim().split(/\r?\n/).filter(Boolean).pop();
      try {
        const parsed = JSON.parse(lastLine || '{}');
        if (res.code === 0 && parsed.ok) {
          frameAnalysis.ok = true;
          frameAnalysis.frames = extracted.map((e, i) => {
            const stats = parsed.frames?.[i] ?? {};
            return {
              index: e.index,
              time: e.time,
              sceneId: e.sceneId,
              file: path.relative(projectDir, e.file).replace(/\\/g, '/'),
              lumaMean: stats.lumaMean,
              lumaStd: stats.lumaStd,
              lumaRange: stats.lumaRange,
              uniqueColors: stats.uniqueColors,
              blank: Boolean(stats.blank),
            };
          });
        } else {
          frameAnalysis.error = parsed.error || res.stderr.slice(-300) || `exit ${res.code}`;
        }
      } catch {
        frameAnalysis.error = `frame analyzer returned invalid JSON: ${res.stderr.slice(-300)}`;
      }
    }
    if (!frameAnalysis.ok) {
      issues.push({ severity: 'error', code: 'frame_analysis_failed', message: frameAnalysis.error });
    }
    for (const f of frameAnalysis.frames) {
      if (f.blank) {
        issues.push({
          severity: 'error',
          code: 'blank_frame',
          message: `Sampled frame is blank at t=${f.time}s (scene ${f.sceneId ?? '?'}): lumaStd=${f.lumaStd}, range=${f.lumaRange}`,
          sceneId: f.sceneId,
          time: f.time,
        });
      }
    }
  }

  // ---- contact sheet
  let contactSheet = null;
  if (extracted.length) {
    contactSheet = path.join(projectDir, 'qa_reports', 'contact_sheet.png');
    try {
      await makeContactSheet(
        extracted.map((e) => e.file),
        extracted.map((e) => `${e.time.toFixed(2)}s${e.sceneId ? ` ${e.sceneId}` : ''}`),
        contactSheet,
        { config, cols: Math.min(4, extracted.length), tileWidth: 360 }
      );
    } catch (err) {
      contactSheet = null;
      warnings.push(`contact sheet failed: ${err.message}`);
    }
  }

  // ---- freeze heuristic (advisory; skipped for very long videos unless configured)
  const motion = { checked: false, freezeEvents: [], warning: null };
  if (probeRes.ok && qaOpts.freezeDetect !== false && probeRes.duration <= (qaOpts.freezeDetectMaxSeconds ?? 600)) {
    try {
      const res = await runProcess(
        resolveTool('ffmpeg', config).path,
        ['-hide_banner', '-nostdin', '-i', videoPath, '-vf', 'freezedetect=n=-60dB:d=1.0', '-map', '0:v:0', '-f', 'null', '-'],
        { timeoutMs: 600000 }
      );
      const events = [...res.stderr.matchAll(/freeze_start:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
      motion.checked = true;
      motion.freezeEvents = events.map((t) => ({ startSeconds: t }));
      if (events.length) warnings.push(`freezedetect reported ${events.length} static period(s) ≥1s (advisory; inspect motion QA)`);
    } catch (err) {
      motion.warning = err.message;
    }
  }

  for (const w of warnings) issues.push({ severity: 'warning', code: 'advisory', message: w });
  for (const e of errors) issues.push({ severity: 'error', code: 'technical', message: e });

  const technicalOk = errors.length === 0;
  const framesOk = Boolean(frameAnalysis.ok && frameAnalysis.frames.length > 0 && frameAnalysis.frames.every((f) => !f.blank));
  const ok = technicalOk && framesOk && extracted.length > 0;
  const report = {
    ok,
    generatedAt: new Date().toISOString(),
    projectId: manifest.id,
    video: videoPath,
    durationSeconds: probeRes.ok ? round(probeRes.duration) : null,
    expectedDurationSeconds: round(expectedDuration),
    technical: { ok: technicalOk, checks: technicalChecks, errors, warnings },
    frames: { ok: framesOk, minStd: frameAnalysis.minStd, error: frameAnalysis.error, samples: frameAnalysis.frames },
    motion,
    contactSheet,
    issues,
    decisions: [],
  };

  ensureDir(path.join(projectDir, 'qa_reports'));
  const jsonPath = path.join(projectDir, 'qa_reports', 'qa_report.json');
  const mdPath = path.join(projectDir, 'qa_reports', 'qa_report.md');
  const historyDir = path.join(projectDir, 'qa_reports', 'history');
  ensureDir(historyDir);
  const stamp = timestampSlug();
  writeJsonAtomic(path.join(historyDir, `qa_${stamp}.json`), report);
  writeJsonAtomic(jsonPath, report);
  fs.writeFileSync(mdPath, renderMarkdown(report), 'utf8');
  onLog(`QA ${ok ? 'PASSED' : 'FAILED'}: ${issues.filter((i) => i.severity === 'error').length} error(s), ${warnings.length} warning(s)`);
  return { ...report, reportJson: path.relative(projectDir, jsonPath).replace(/\\/g, '/'), reportMd: path.relative(projectDir, mdPath).replace(/\\/g, '/') };
}

function renderMarkdown(report) {
  const lines = [];
  lines.push(`# QA report — ${report.projectId}`);
  lines.push('');
  lines.push(`**Result:** ${report.ok ? 'PASS' : 'FAIL'}  `);
  lines.push(`**Generated:** ${report.generatedAt}  `);
  lines.push(`**Video:** \`${report.video}\`  `);
  lines.push(`**Duration:** ${report.durationSeconds}s (expected ${report.expectedDurationSeconds}s)`);
  lines.push('');
  lines.push('## Technical checks');
  lines.push('| Check | Result | Detail |');
  lines.push('|---|---|---|');
  for (const c of report.technical.checks) lines.push(`| ${c.name} | ${c.ok ? 'PASS' : 'FAIL'} | ${String(c.detail).replace(/\|/g, '\\|')} |`);
  lines.push('');
  lines.push('## Sampled frames');
  lines.push('| # | Time (s) | Scene | Luma mean | Luma std | Unique colors | Blank |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const f of report.frames.samples) {
    lines.push(`| ${f.index} | ${f.time} | ${f.sceneId ?? '—'} | ${f.lumaMean ?? '?'} | ${f.lumaStd ?? '?'} | ${f.uniqueColors ?? '?'} | ${f.blank ? 'YES' : 'no'} |`);
  }
  lines.push('');
  lines.push('## Motion heuristic');
  lines.push(report.motion.checked ? `freezedetect events: ${report.motion.freezeEvents.length} (advisory)` : `not checked${report.motion.warning ? `: ${report.motion.warning}` : ''}`);
  lines.push('');
  if (report.issues.length) {
    lines.push('## Issues');
    for (const i of report.issues) lines.push(`- **${i.severity}** \`${i.code}\`: ${i.message}`);
    lines.push('');
  }
  if (report.contactSheet) {
    lines.push('## Contact sheet');
    lines.push(`![contact sheet](${path.basename(report.contactSheet)})`);
    lines.push('');
  }
  return lines.join('\n');
}

export async function rerunQA(projectDir, manifest, videoPath, opts = {}) {
  return runQA({ projectDir, manifest, videoPath, config: loadConfig(), ...opts });
}

export function loadLatestQaReport(projectDir) {
  return readJson(path.join(projectDir, 'qa_reports', 'qa_report.json'), null);
}
