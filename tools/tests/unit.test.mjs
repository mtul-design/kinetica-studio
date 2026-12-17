import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, TOOLS_DIR, loadConfig, resolveTool, sha256 } from '../core/tools.mjs';
import {
  ManifestError,
  loadManifest,
  migrateManifest,
  sceneAtTime,
  sceneTimeline,
  totalFrames,
  validateManifest,
} from '../core/motion_spec/index.mjs';
import { detectEngine, planFromBrief } from '../core/director.mjs';
import { JobStore } from '../core/job.mjs';
import { sampleTimes } from '../quality/qa.mjs';
import { resolvePreviewFrames } from '../core/preview.mjs';
import { sceneSignature, checkSceneCache, sceneMarkerPath, sceneClipPath } from '../core/pipeline.mjs';

const baseManifest = () => ({
  version: 1,
  id: 'unit-demo',
  format: { width: 1920, height: 1080, fps: 30 },
  scenes: [
    { id: 's1', engine: 'remotion', durationFrames: 90, entry: 'index.tsx', composition: 'UnitOne' },
    { id: 's2', engine: 'blender', durationSeconds: 4, source: 'scene.py' },
  ],
});

test('MotionSpec accepts arbitrary project durations (no 15s/900-frame cap)', () => {
  for (const seconds of [5, 15, 30, 60, 300, 1800, 3600]) {
    const m = validateManifest({
      version: 1,
      id: 'long',
      format: { width: 1920, height: 1080, fps: 30 },
      scenes: [{ id: 'main', engine: 'remotion', durationSeconds: seconds, entry: 'index.tsx', composition: 'Main' }],
    });
    assert.equal(m.scenes[0].durationFrames, Math.round(seconds * 30));
    assert.equal(totalFrames(m), Math.round(seconds * 30));
  }
});

test('MotionSpec applies defaults and computes timeline', () => {
  const m = validateManifest(baseManifest());
  assert.equal(m.output, 'exports/unit-demo.mp4');
  assert.equal(m.scenes[0].startFrame, 0);
  assert.equal(m.scenes[1].durationFrames, 120);
  assert.equal(totalFrames(m), 210);
  assert.deepEqual(
    sceneTimeline(m).map((s) => [s.id, s.timelineStartFrame, s.timelineEndFrame]),
    [
      ['s1', 0, 89],
      ['s2', 90, 209],
    ]
  );
  assert.equal(sceneAtTime(m, 1.0).id, 's1');
  assert.equal(sceneAtTime(m, 3.5).id, 's2');
  assert.equal(sceneAtTime(m, 100), null);
});

test('MotionSpec rejects invalid manifests with actionable errors', () => {
  const cases = [
    [{ ...baseManifest(), version: 2 }, /version must be 1/],
    [{ ...baseManifest(), format: { width: 1921, height: 1080, fps: 30 } }, /positive even/],
    [{ ...baseManifest(), scenes: [] }, /non-empty array/],
    [{ ...baseManifest(), scenes: [{ id: 'a', engine: 'magic', durationFrames: 10 }] }, /engine must be one of/],
    [{ ...baseManifest(), scenes: [{ id: 'a', engine: 'remotion', durationFrames: 10 }] }, /entry is required/],
    [{ ...baseManifest(), scenes: [{ id: 'a', engine: 'blender', durationFrames: 10, source: '../evil.py' }] }, /relative to the project/],
    [
      {
        ...baseManifest(),
        scenes: [
          { id: 'dup', engine: 'remotion', durationFrames: 10, entry: 'a.tsx', composition: 'A' },
          { id: 'dup', engine: 'remotion', durationFrames: 10, entry: 'a.tsx', composition: 'B' },
        ],
      },
      /duplicated/,
    ],
    [{ ...baseManifest(), output: '../outside.mp4' }, /stay inside the project/],
  ];
  for (const [manifest, pattern] of cases) {
    assert.throws(() => validateManifest(manifest), (err) => err instanceof ManifestError && pattern.test(err.message));
  }
});

test('MotionSpec migration upgrades unversioned manifests', () => {
  const migrated = migrateManifest({ ...baseManifest(), version: undefined });
  assert.equal(migrated.version, 1);
  assert.equal(validateManifest(migrated).id, 'unit-demo');
});

test('Director picks Blender for 3D/material/physics clauses and Remotion for 2D/UI/data', () => {
  assert.equal(detectEngine('стеклянный торус, камера и студийный свет'), 'blender');
  assert.equal(detectEngine('кинетическая типографика и дашборд с графиками'), 'remotion');
  const plan = planFromBrief({
    id: 'plan-demo',
    brief: 'Сцена 1: кинетическая типографика 3 секунды. Сцена 2: 3D стеклянный торус и камера 4s. Сцена 3: дашборд со статистикой 5s',
    durationSeconds: 12,
    fps: 30,
  });
  assert.deepEqual(plan.scenes.map((s) => s.engine), ['remotion', 'blender', 'remotion']);
  assert.deepEqual(plan.scenes.map((s) => s.durationFrames), [90, 120, 150]);
  assert.equal(totalFrames(plan), 360);
  assert.equal(plan.scenes[1].source.startsWith('source/blender/'), true);
  assert.equal(plan.scenes[0].composition, 'Scene1');
});

test('Director plans long-form and vertical projects without a 15s cap', () => {
  const plan = planFromBrief({
    id: 'lecture',
    brief: 'Титры и инфографика. 3D схема установки.',
    durationSeconds: 300,
    fps: 30,
    vertical: true,
  });
  assert.equal(plan.format.width, 1080);
  assert.equal(plan.format.height, 1920);
  assert.equal(totalFrames(plan), 9000);
  assert.equal(plan.scenes.length, 2);
  assert.deepEqual(plan.scenes.map((s) => s.engine), ['remotion', 'blender']);
});

test('JobStore persists progress, scene states and survives reload', () => {
  const m = validateManifest(baseManifest());
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kinetica-job-'));
  try {
    const store = JobStore.create(tmp, { manifest: m, options: { test: true } });
    assert.equal(store.job.status, 'queued');
    store.event('job.start', 'started');
    store.update((job) => {
      job.status = 'running';
      job.scenes.s1.status = 'succeeded';
      job.scenes.s2.status = 'running';
      job.scenes.s2.framesDone = 45;
    });
    store.recomputeProgress(m);
    assert.equal(store.job.totalFrames, 210);
    assert.equal(store.job.completedFrames, 90 + 45);
    assert.ok(Math.abs(store.job.progress - 135 / 210) < 1e-9);
    store.save(true);
    const reopened = JobStore.open(tmp, store.job.id);
    assert.equal(reopened.job.scenes.s2.framesDone, 45);
    assert.equal(JobStore.latest(tmp).job.id, store.job.id);
    assert.match(JobStore.summary(reopened.job), /Progress: 64\.3%/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('QA sample times avoid frame 0 and include scene boundaries', () => {
  const m = validateManifest(baseManifest());
  const times = sampleTimes(m, { sampleFrames: 6 });
  assert.ok(times.length >= 6);
  assert.ok(times.every((t) => t > 0 && t < 7));
  assert.ok(times.some((t) => Math.abs(t - (3 - 0.12)) < 0.011));
  assert.ok(times.some((t) => Math.abs(t - (3 + 0.12)) < 0.011));
});

test('Preview frames default to start/mid/end and clamp explicit scene-local frames', () => {
  assert.deepEqual(resolvePreviewFrames(90), [0, 45, 89]);
  assert.deepEqual(resolvePreviewFrames(8, '0,4,99'), [0, 4, 7]);
  assert.deepEqual(resolvePreviewFrames(12, '3,3,1'), [3, 1]);
  assert.deepEqual(resolvePreviewFrames(1), [0]);
  assert.deepEqual(resolvePreviewFrames(10, ''), [0, 5, 9]);
});

test('Scene signatures invalidate when source content changes, cache checks detect it', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kinetica-sig-'));
  try {
    const manifest = validateManifest(baseManifest(), { projectDir: null });
    fs.writeFileSync(path.join(tmp, 'scene.py'), 'print("v1")\n');
    const sig1 = sceneSignature(tmp, manifest, manifest.scenes[1]);
    fs.writeFileSync(path.join(tmp, 'scene.py'), 'print("v2")\n');
    const sig2 = sceneSignature(tmp, manifest, manifest.scenes[1]);
    assert.notEqual(sig1, sig2);
    // No marker yet -> cache invalid with clear reason
    assert.equal(checkSceneCache(tmp, manifest, manifest.scenes[1]).valid, false);
    assert.equal(sceneMarkerPath(tmp, manifest.scenes[1]).endsWith(path.join('renders', 'scenes', 's2.json')), true);
    assert.equal(sceneClipPath(tmp, manifest.scenes[1]).endsWith(path.join('renders', 'scenes', 's2.mp4')), true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Tool discovery resolves bundled Node and local FFmpeg/Blender configuration', () => {
  const config = loadConfig();
  assert.equal(resolveTool('node', config).found, true);
  assert.equal(resolveTool('ffmpeg', config).found, true);
  assert.equal(resolveTool('ffprobe', config).found, true);
  // Blender is verified by integration tests / doctor; assert config points to an existing path when absolute.
  const blender = resolveTool('blender', config);
  if (blender.found) assert.ok(fs.existsSync(blender.path));
  assert.equal(sha256('a').length, 64);
  assert.equal(path.isAbsolute(ROOT), true);
  assert.equal(TOOLS_DIR, path.join(ROOT, 'tools'));
  assert.equal(fs.existsSync(path.join(ROOT, 'tools', 'node', 'node.exe')), true, 'bundled Node stays in tools/node');
  assert.equal(fs.existsSync(path.join(ROOT, 'projects', 'node_modules')), true, 'projects/node_modules junction resolves Remotion deps from tools/node_modules');
});

test('Existing baseline projects still resolve to 900 frames / 60fps via config fallback', () => {
  // Template now reads project.json (default 15s at 60fps, but duration is data, not a global cap).
  const templateProject = JSON.parse(fs.readFileSync(path.join(ROOT, 'projects', '_template', 'project.json'), 'utf8'));
  assert.equal(templateProject.fps, 60);
  assert.equal(templateProject.durationInFrames, 900);
  const templateIndex = fs.readFileSync(path.join(ROOT, 'projects', '_template', 'index.tsx'), 'utf8');
  assert.match(templateIndex, /durationInFrames=\{project\.durationInFrames\}/);
  assert.doesNotMatch(templateIndex, /durationInFrames=\{900\}/);
});
