import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, TOOLS_DIR, ensureDir, runProcess } from '../core/tools.mjs';
import { doctor } from '../engines/index.mjs';
import { runProject } from '../core/pipeline.mjs';
import { loadManifest, totalFrames } from '../core/motion_spec/index.mjs';
import { probe } from '../engines/ffmpeg.mjs';
import { runQA } from '../quality/qa.mjs';
import { runFfmpeg } from '../engines/ffmpeg.mjs';
import { assetProviders, generateAsset } from '../integrations/asset_providers.mjs';

const health = await doctor();
const TEST_ROOT = path.join(TOOLS_DIR, 'temp', 'kinetica-tests');
const FIXTURE = path.join(TOOLS_DIR, 'tests', 'fixtures', 'smoke');
const CLI = path.join(TOOLS_DIR, 'scripts', 'kinetica.mjs');
const skipEngines = health.engines.remotion.ok && health.engines.blender.ok && health.media.ok ? false : 'Remotion, Blender or FFmpeg is unavailable';

function freshFixture(name) {
  const dest = path.join(TEST_ROOT, name);
  fs.rmSync(dest, { recursive: true, force: true });
  ensureDir(TEST_ROOT);
  fs.cpSync(FIXTURE, dest, { recursive: true });
  // MotionSpec requires manifest.id === project directory name.
  const manifestPath = path.join(dest, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.id = name;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  return dest;
}

function mtime(file) {
  return fs.statSync(file).mtimeMs;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('doctor verifies Remotion, Blender background Python, FFmpeg/FFprobe and QA Python', async () => {
  assert.equal(health.engines.remotion.ok, true, `Remotion: ${health.engines.remotion.reason}`);
  assert.ok(health.engines.remotion.version, 'Remotion version detected');
  if (!health.engines.blender.ok) {
    assert.fail(`Blender unavailable: ${health.engines.blender.reason}`);
  }
  assert.ok(health.engines.blender.version, 'Blender version detected');
  assert.equal(health.engines.blender.backgroundOk, true, 'Blender Python API works in background mode');
  assert.ok(health.engines.blender.pythonVersion, 'Blender bundled Python version detected');
  assert.equal(health.media.ffmpeg.ok, true);
  assert.equal(health.media.ffprobe.ok, true);
  assert.equal(health.tools.python.ok, true, 'Python + Pillow/NumPy available for QA frame analysis');
});

test('pipeline renders Blender + Remotion scenes, assembles with FFmpeg, validates QA and reuses cache', { skip: skipEngines }, async () => {
  const dir = freshFixture('smoke');
  const job1 = await runProject(dir, {});
  assert.equal(job1.status, 'succeeded', job1.error || 'job failed');
  assert.equal(job1.progress, 1);
  assert.equal(job1.scenes['cube-3d'].status, 'succeeded');
  assert.equal(job1.scenes['card-2d'].status, 'succeeded');
  assert.equal(job1.scenes['cube-3d'].cached, false);
  assert.equal(job1.scenes['card-2d'].attempts, 1);

  // Generated Blender projects and clips exist
  assert.ok(fs.existsSync(path.join(dir, 'source', 'blender', 'generated', 'cube-3d.blend')), 'Blender .blend generated');
  const clipBlender = path.join(dir, 'renders', 'scenes', 'cube-3d.mp4');
  const clipRemotion = path.join(dir, 'renders', 'scenes', 'card-2d.mp4');
  assert.ok(fs.existsSync(clipBlender));
  assert.ok(fs.existsSync(clipRemotion));

  // Final export: 20 frames @24fps, yuv420p h264, assembled from both engines
  const out = path.join(dir, 'exports', 'smoke.mp4');
  assert.ok(fs.existsSync(out));
  const p = await probe(out);
  assert.equal(p.ok, true);
  assert.equal(p.width, 320);
  assert.equal(p.height, 180);
  assert.equal(p.nbFrames, 20);
  assert.ok(Math.abs(p.duration - 20 / 24) < 0.05);
  assert.equal(p.pixFmt, 'yuv420p');
  assert.equal(p.hasAudio, false);

  // QA report exists and passed
  const qa = JSON.parse(fs.readFileSync(path.join(dir, 'qa_reports', 'qa_report.json'), 'utf8'));
  assert.equal(qa.ok, true, JSON.stringify(qa.issues));
  assert.ok(fs.existsSync(path.join(dir, 'qa_reports', 'contact_sheet.png')));
  assert.ok(fs.existsSync(path.join(dir, 'qa_reports', 'qa_report.md')));

  // Probe progress events were recorded (asynchronous-ready job log)
  assert.ok(job1.events.some((e) => e.type === 'scene.start'));
  assert.ok(job1.events.some((e) => e.type === 'assembly.done'));
  assert.ok(job1.events.some((e) => e.type === 'qa.result'));

  // Second run without changes -> both scenes cached, clips untouched
  const bM = mtime(clipBlender);
  const rM = mtime(clipRemotion);
  const job2 = await runProject(dir, {});
  assert.equal(job2.status, 'succeeded', job2.error || 'cached run failed');
  assert.equal(job2.scenes['cube-3d'].cached, true);
  assert.equal(job2.scenes['card-2d'].cached, true);
  assert.equal(job2.scenes['cube-3d'].attempts, 0);
  assert.equal(mtime(clipBlender), bM);
  assert.equal(mtime(clipRemotion), rM);

  // Change only the Remotion source -> only that scene re-renders; Blender stays cached
  fs.appendFileSync(path.join(dir, 'source', 'remotion', 'index.tsx'), '\n// cache invalidation probe\n');
  const job3 = await runProject(dir, {});
  assert.equal(job3.status, 'succeeded', job3.error || 'incremental run failed');
  assert.equal(job3.scenes['cube-3d'].cached, true);
  assert.equal(job3.scenes['card-2d'].cached, false);
  assert.equal(mtime(clipBlender), bM);
  assert.notEqual(mtime(clipRemotion), rM);
});

test('a failed scene does not discard completed scenes; fixing it reuses the cache', { skip: skipEngines }, async () => {
  const dir = freshFixture('recovery');
  const manifestPath = path.join(dir, 'manifest.json');
  const original = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const broken = {
    ...original,
    maxSceneAttempts: 1,
    qa: { sampleFrames: 4, minStd: 2.0, freezeDetect: false },
    scenes: [
      ...original.scenes.map((s) => ({ ...s, settings: { ...s.settings, chunkFrames: 4 } })),
      {
        id: 'broken-2d',
        engine: 'remotion',
        durationFrames: 12,
        entry: 'source/remotion/index.tsx',
        composition: 'NoSuchComposition',
        settings: { chunkFrames: 12, crf: 24, concurrency: 2 },
      },
    ],
  };
  fs.writeFileSync(manifestPath, JSON.stringify(broken, null, 2));

  const jobFail = await runProject(dir, {});
  assert.equal(jobFail.status, 'failed');
  assert.equal(jobFail.scenes['cube-3d'].status, 'succeeded');
  assert.equal(jobFail.scenes['card-2d'].status, 'succeeded');
  assert.equal(jobFail.scenes['broken-2d'].status, 'failed');
  assert.match(jobFail.scenes['broken-2d'].error, /composition|NoSuchComposition/i);
  assert.equal(fs.existsSync(path.join(dir, 'exports', 'smoke.mp4')), false, 'no final export while a scene is failed');
  assert.ok(fs.existsSync(path.join(dir, 'renders', 'scenes', 'cube-3d.mp4')));
  assert.ok(fs.existsSync(path.join(dir, 'renders', 'scenes', 'card-2d.mp4')));
  const bM = mtime(path.join(dir, 'renders', 'scenes', 'cube-3d.mp4'));
  const rM = mtime(path.join(dir, 'renders', 'scenes', 'card-2d.mp4'));

  // Fix only the broken scene definition (point it at the existing valid composition)
  const fixed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const bad = fixed.scenes.find((s) => s.id === 'broken-2d');
  bad.composition = 'SmokeCard';
  bad.startFrame = 0;
  fs.writeFileSync(manifestPath, JSON.stringify(fixed, null, 2));

  const jobOk = await runProject(dir, {});
  assert.equal(jobOk.status, 'succeeded', jobOk.error || 'recovery run failed');
  assert.equal(jobOk.scenes['cube-3d'].cached, true);
  assert.equal(jobOk.scenes['card-2d'].cached, true);
  assert.equal(jobOk.scenes['broken-2d'].cached, false);
  assert.equal(jobOk.scenes['broken-2d'].attempts, 1);
  assert.equal(mtime(path.join(dir, 'renders', 'scenes', 'cube-3d.mp4')), bM);
  assert.equal(mtime(path.join(dir, 'renders', 'scenes', 'card-2d.mp4')), rM);
  const p = await probe(path.join(dir, 'exports', 'smoke.mp4'));
  assert.equal(p.nbFrames, 8 + 12 + 12);
  const qa = JSON.parse(fs.readFileSync(path.join(dir, 'qa_reports', 'qa_report.json'), 'utf8'));
  assert.equal(qa.ok, true, JSON.stringify(qa.issues));
});

test('look-dev preview renders cheap stills and contact sheets without a full scene render', { skip: skipEngines, timeout: 180000 }, async () => {
  const dir = freshFixture('preview');
  const relDir = path.relative(ROOT, dir).replace(/\\/g, '/');
  const cli = await runProcess(
    process.execPath,
    [CLI, 'preview', relDir, '--frames=0,4,7', '--scale=50', '--samples=4'],
    { cwd: ROOT }
  );
  assert.equal(cli.code, 0, `${cli.stderr}\n${cli.stdout}`);
  const lookdev = path.join(dir, 'previews', 'lookdev');
  for (const [sceneId, frames] of [
    ['cube-3d', ['0000', '0004', '0007']],
    ['card-2d', ['0000', '0004', '0007']],
  ]) {
    assert.ok(fs.existsSync(path.join(lookdev, `${sceneId}_sheet.png`)), `${sceneId} sheet missing`);
    for (const f of frames) {
      const png = path.join(lookdev, sceneId, `f${f}.png`);
      assert.ok(fs.existsSync(png), `${sceneId} frame ${f} missing`);
      assert.equal(fs.readFileSync(png).subarray(1, 4).toString('ascii'), 'PNG');
    }
    // Preview must not produce a rendered scene clip or reuse pipeline cache markers.
    assert.equal(fs.existsSync(path.join(dir, 'renders', 'scenes', `${sceneId}.mp4`)), false);
  }
  assert.equal(fs.existsSync(path.join(lookdev, 'cube-3d', 'tmp_0_0001.png')), false, 'temporary Blender frame must be renamed');
});

test('detached async render returns a job id, reports progress and finishes', { skip: skipEngines, timeout: 240000 }, async () => {
  const dir = freshFixture('detached');
  const relDir = path.relative(ROOT, dir).replace(/\\/g, '/');
  const cli = await runProcess(process.execPath, [CLI, 'render', relDir, '--detach'], { cwd: ROOT });
  assert.equal(cli.code, 0, cli.stderr);
  const match = cli.stdout.match(/JOB_ID:\s*(\S+)/);
  assert.ok(match, `JOB_ID not printed: ${cli.stdout}`);
  const jobId = match[1];
  const jobFile = path.join(dir, 'jobs', `${jobId}.json`);
  assert.ok(fs.existsSync(jobFile), 'job file created before worker finishes');
  const initial = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
  assert.ok(['queued', 'running', 'succeeded'].includes(initial.status));

  let job = initial;
  const deadline = Date.now() + 200000;
  while (Date.now() < deadline) {
    job = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
    if (job.status === 'succeeded' || job.status === 'failed') break;
    await sleep(500);
  }
  assert.equal(job.status, 'succeeded', job.error || `job timed out in state ${job.status}`);
  assert.equal(job.id, jobId);
  assert.equal(job.progress, 1);
  assert.equal(job.completedFrames, job.totalFrames);
  assert.ok(fs.existsSync(path.join(dir, 'exports', 'smoke.mp4')));
  assert.ok(fs.existsSync(path.join(dir, 'logs', `${jobId}.log`)));

  const status = await runProcess(process.execPath, [CLI, 'status', relDir, '--job', jobId, '--json'], { cwd: ROOT });
  assert.equal(status.code, 0, status.stderr);
  const parsed = JSON.parse(status.stdout);
  assert.equal(parsed.id, jobId);
  assert.equal(parsed.status, 'succeeded');
});

test('QA objectively rejects a blank video even when technical parameters match', async () => {
  const dir = path.join(TEST_ROOT, 'qa-blank');
  fs.rmSync(dir, { recursive: true, force: true });
  ensureDir(path.join(dir, 'renders'));
  fs.writeFileSync(path.join(dir, 'entry.tsx'), '// dummy\n');
  const manifest = loadManifestFixture(dir, {
    version: 1,
    id: 'qa-blank',
    format: { width: 320, height: 180, fps: 24 },
    scenes: [{ id: 'flat', engine: 'remotion', durationFrames: 12, entry: 'entry.tsx', composition: 'Flat' }],
    qa: { sampleFrames: 4, minStd: 2.0, freezeDetect: false },
  });
  const video = path.join(dir, 'renders', 'blank.mp4');
  await runFfmpeg(
    ['-y', '-f', 'lavfi', '-i', 'color=c=0x101010:s=320x180:r=24:d=0.5', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video],
    {}
  );
  const report = await runQA({ projectDir: dir, manifest, videoPath: video, config: {} });
  assert.equal(report.technical.ok, true, JSON.stringify(report.technical.errors));
  assert.equal(report.frames.ok, false);
  assert.equal(report.ok, false);
  assert.ok(report.issues.some((i) => i.code === 'blank_frame'));
  assert.ok(report.issues.some((i) => i.sceneId === 'flat'));
});

test('local procedural asset provider is deterministic, cached and metadata-tracked; remote provider reports unconfigured', async () => {
  const dir = path.join(TEST_ROOT, 'assets');
  fs.rmSync(dir, { recursive: true, force: true });
  const outA = path.join(dir, 'poster-a.png');
  const req = { provider: 'local-procedural', prompt: 'abstract glass poster', outPath: outA, width: 320, height: 180, seed: 42 };
  const r1 = await generateAsset(req);
  assert.equal(r1.ok, true);
  assert.equal(r1.cached, false);
  assert.ok(fs.existsSync(outA));
  assert.ok(fs.existsSync(`${outA}.meta.json`));
  assert.equal(fs.readFileSync(outA).subarray(1, 4).toString('ascii'), 'PNG');
  assert.equal(r1.meta.sha256.length, 64);
  const r2 = await generateAsset(req);
  assert.equal(r2.cached, true);
  const outB = path.join(dir, 'poster-b.png');
  const r3 = await generateAsset({ ...req, outPath: outB });
  assert.equal(r3.cached, false);
  assert.equal(r3.meta.sha256, r1.meta.sha256, 'same seed must produce identical image bytes');
  const outC = path.join(dir, 'poster-c.png');
  const r4 = await generateAsset({ ...req, outPath: outC, seed: 43 });
  assert.notEqual(r4.meta.sha256, r1.meta.sha256, 'different seed must change the image');
  if (!process.env.OPENAI_API_KEY && !process.env.IMAGE_API_KEY) {
    const remote = assetProviders['openai-compatible'];
    const h = await remote.health();
    assert.equal(h.ok, false);
    assert.match(h.reason, /no API key/);
    await assert.rejects(() => generateAsset({ provider: 'openai-compatible', prompt: 'x', outPath: outC }), /not configured/);
  }
});

test('kept project ionfold has a 30s export with passing QA report', async () => {
  const dir = path.join(ROOT, 'projects', 'ionfold');
  const manifest = loadManifest(dir, { expectedId: 'ionfold' });
  const out = path.join(dir, manifest.output);
  assert.ok(fs.existsSync(out), `ionfold: export missing (${manifest.output})`);
  assert.ok(totalFrames(manifest) / manifest.format.fps > 15, 'ionfold timeline must exceed 15s');
  const p = await probe(out);
  assert.equal(p.ok, true);
  assert.ok(p.duration > 29, `ionfold: ${p.duration}s must be ~30s`);
  assert.equal(p.hasAudio, true);
  const qa = JSON.parse(fs.readFileSync(path.join(dir, 'qa_reports', 'qa_report.json'), 'utf8'));
  assert.equal(qa.ok, true, `ionfold QA issues: ${JSON.stringify(qa.issues)}`);
});

function loadManifestFixture(dir, raw) {
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(raw, null, 2));
  return loadManifest(dir, { expectedId: path.basename(dir) });
}
