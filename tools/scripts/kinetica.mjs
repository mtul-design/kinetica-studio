#!/usr/bin/env node
// Kinetica Studio CLI — unified entry point for environment checks, planning, rendering, status and QA.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT, TOOLS_DIR, ensureDir, loadConfig, writeJsonAtomic } from '../core/tools.mjs';
import { doctor, printDoctor } from '../engines/index.mjs';
import { loadManifest } from '../core/motion_spec/index.mjs';
import { describePlan, planFromBrief } from '../core/director.mjs';
import { runProject } from '../core/pipeline.mjs';
import { JobStore } from '../core/job.mjs';
import { runQA } from '../quality/qa.mjs';
import { renderPreviews } from '../core/preview.mjs';
import { assetProviders, generateAsset } from '../integrations/asset_providers.mjs';

const VALUE_FLAGS = new Set([
  'brief',
  'duration',
  'fps',
  'width',
  'height',
  'scene',
  'scene-force',
  'max-attempts',
  'job',
  'video',
  'job-id',
  'prompt',
  'out',
  'seed',
  'style',
  'provider',
  'size',
  'model',
  'frames',
  'scale',
  'samples',
  'engine',
]);

function parseArgv(argv) {
  const positional = [];
  const flags = {};
  const add = (key, value) => {
    if (key in flags) flags[key] = [].concat(flags[key], value);
    else flags[key] = value;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      positional.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    if (eq !== -1) {
      add(a.slice(2, eq), a.slice(eq + 1));
    } else {
      const key = a.slice(2);
      if (VALUE_FLAGS.has(key) && i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        add(key, argv[i + 1]);
        i += 1;
      } else {
        add(key, true);
      }
    }
  }
  return { positional, flags };
}

function listOf(value) {
  if (!value) return null;
  return [].concat(value).flatMap((v) => String(v).split(',')).map((s) => s.trim()).filter(Boolean);
}

function projectDirOf(name) {
  if (!name) throw new Error('Project name required');
  const direct = path.resolve(process.cwd(), name);
  let dir;
  if (fs.existsSync(path.join(direct, 'manifest.json'))) dir = direct;
  else if (path.isAbsolute(name)) dir = name;
  else dir = path.join(ROOT, 'projects', name);
  if (!fs.existsSync(dir)) throw new Error(`Project not found: ${dir}`);
  return dir;
}

function help() {
  return `Kinetica Studio — autonomous motion design production system (Remotion + Blender + FFmpeg)

Usage (from the workspace root; only projects/ and tools/ live there, Node is bundled in tools/node):
  tools\\node\\node.exe tools\\scripts\\kinetica.mjs <command> [options]

Commands:
  doctor [--json]
      Detect Remotion, Blender, FFmpeg/FFprobe, Python (QA) and report versions/background Python support.

  plan <project> --brief="..." [--duration=20] [--fps=30] [--vertical] [--write]
      Director: analyze the brief, pick Remotion/Blender per scene and build a MotionSpec manifest.
      --write saves projects/<project>/manifest.json (requires --force to overwrite).

  render <project> [--scene=id,id] [--force] [--scene-force=id] [--max-attempts=N] [--detach] [--json]
      Render scenes independently (resumable, per-scene cache), assemble with FFmpeg, run QA.
      Completed scenes with unchanged sources/settings are reused; failed scenes retry independently.
      --detach starts an asynchronous worker and returns a job id immediately.

  status <project> [--job=id] [--watch] [--json]
      Show job progress/scene states. --watch follows until the job finishes.

  qa <project> [--video=relative/path.mp4]
      Re-run technical + sampled-frame QA on the final export.

  preview <project> [--scene=id,id] [--frames=0,45,90] [--scale=50] [--samples=8] [--engine=workbench|eevee|cycles] [--json]
      Cheap look-dev stills for manifest scenes (start/mid/end by default) + contact sheets in
      previews/lookdev/<sceneId>_sheet.png. Blender renders from the generated .blend at reduced
      resolution/samples; Remotion reuses qa-stills. Review the sheet before a full render.

  asset --prompt="..." [--out=path.png] [--width=1280] [--height=720] [--seed=N] [--style=auto|dark|light]
        [--provider=local-procedural|openai-compatible] [--json]
      Generate an image asset through the provider interface. local-procedural works offline
      (Pillow + NumPy). openai-compatible requires OPENAI_API_KEY / OPENAI_BASE_URL.

  list
      List projects and available manifests/Remotion configs.

  engines
      Show asset/model provider status (offline-safe).
`;
}

async function cmdDoctor(flags) {
  const report = await doctor(loadConfig());
  if (flags.json) console.log(JSON.stringify(report, null, 2));
  else console.log(printDoctor(report));
  return report.ok ? 0 : 1;
}

async function cmdPlan(positional, flags) {
  const name = positional[0];
  if (!name) throw new Error('plan: project name required');
  if (!flags.brief) throw new Error('plan: --brief="..." is required');
  const manifest = planFromBrief({
    id: path.basename(name),
    brief: String(flags.brief),
    durationSeconds: flags.duration !== undefined ? Number(flags.duration) : undefined,
    fps: flags.fps !== undefined ? Number(flags.fps) : undefined,
    width: flags.width !== undefined ? Number(flags.width) : undefined,
    height: flags.height !== undefined ? Number(flags.height) : undefined,
    vertical: Boolean(flags.vertical),
  });
  console.log(describePlan(manifest));
  if (flags.write) {
    const dir = path.join(ROOT, 'projects', path.basename(name));
    ensureDir(dir);
    const file = path.join(dir, 'manifest.json');
    if (fs.existsSync(file) && !flags.force) throw new Error(`manifest already exists: ${file} (use --force to overwrite)`);
    writeJsonAtomic(file, manifest);
    console.log(`\nManifest written: ${path.relative(ROOT, file)}`);
  } else {
    console.log('\n(dry run — add --write to save manifest.json)');
  }
  return 0;
}

async function cmdRender(positional, flags) {
  const name = positional[0];
  if (!name) throw new Error('render: project name required');
  const projectDir = projectDirOf(name);
  const manifest = loadManifest(projectDir, { expectedId: path.basename(projectDir) });
  const scenes = listOf(flags.scene);
  const forceScenes = listOf(flags['scene-force']) ?? [];
  const opts = {
    scenes,
    force: Boolean(flags.force),
    forceScenes,
    maxAttempts: flags['max-attempts'] !== undefined ? Number(flags['max-attempts']) : undefined,
    assemble: flags.assemble !== 'false',
  };
  if (flags.detach) {
    const jobId = JobStore.newJobId();
    const store = JobStore.create(projectDir, {
      manifest,
      jobId,
      status: 'queued',
      options: { scenes, force: opts.force, assemble: opts.assemble },
    });
    store.event('job.queued', `Detached worker queued for ${manifest.id}`);
    const workerArgs = [path.join(TOOLS_DIR, 'scripts', 'kinetica-worker.mjs'), name, `--job-id=${jobId}`];
    if (scenes) workerArgs.push(`--scene=${scenes.join(',')}`);
    if (opts.force) workerArgs.push('--force');
    if (forceScenes.length) workerArgs.push(`--scene-force=${forceScenes.join(',')}`);
    if (opts.maxAttempts) workerArgs.push(`--max-attempts=${opts.maxAttempts}`);
    if (!opts.assemble) workerArgs.push('--assemble=false');
    const logDir = path.join(projectDir, 'logs');
    ensureDir(logDir);
    const logPath = path.join(logDir, `${jobId}.log`);
    const child = spawn(process.execPath, workerArgs, {
      cwd: ROOT,
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: { ...process.env },
    });
    await new Promise((resolve, reject) => {
      child.once('spawn', resolve);
      child.once('error', reject);
    });
    child.unref();
    console.log(`JOB_ID: ${jobId}`);
    console.log(`STATUS: queued (running asynchronously)`);
    console.log(`JOB_FILE: ${path.relative(ROOT, store.file)}`);
    console.log(`LOG_FILE: ${path.relative(ROOT, logPath)}`);
    console.log(`FOLLOW: tools\\node\\node.exe tools\\scripts\\kinetica.mjs status ${name} --job=${jobId} --watch`);
    return 0;
  }
  const job = await runProject(projectDir, opts);
  if (flags.json) console.log(JSON.stringify(job, null, 2));
  else console.log(`\n${JobStore.summary(job)}`);
  return job.status === 'succeeded' ? 0 : 1;
}

function readJob(projectDir, jobId) {
  if (jobId) return JobStore.open(projectDir, jobId);
  const latest = JobStore.latest(projectDir);
  if (!latest) throw new Error('No jobs found for this project');
  return latest;
}

async function cmdStatus(positional, flags) {
  const name = positional[0];
  const projectDir = projectDirOf(name);
  const jobId = flags.job ? String(flags.job) : null;
  if (flags.watch) {
    let lastLine = '';
    for (;;) {
      const store = readJob(projectDir, jobId);
      const j = store.job;
      const line = `[${j.status}] ${j.id} ${(j.progress * 100).toFixed(1)}% (${j.completedFrames}/${j.totalFrames})${j.current ? ` ${j.current.stage}${j.current.sceneId ? ` ${j.current.sceneId}` : ''}` : ''}`;
      if (line !== lastLine) {
        if (!flags.json) process.stdout.write(line + '\n');
        lastLine = line;
      }
      if (j.status !== 'queued' && j.status !== 'running') {
        if (flags.json) console.log(JSON.stringify(j, null, 2));
        else console.log(`\n${JobStore.summary(j)}`);
        return j.status === 'succeeded' ? 0 : 1;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  const store = readJob(projectDir, jobId);
  if (flags.json) console.log(JSON.stringify(store.job, null, 2));
  else console.log(JobStore.summary(store.job));
  return 0;
}

async function cmdQa(positional, flags) {
  const name = positional[0];
  const projectDir = projectDirOf(name);
  const manifest = loadManifest(projectDir, { expectedId: path.basename(projectDir) });
  const video = flags.video ? path.resolve(projectDir, String(flags.video)) : path.resolve(projectDir, manifest.output);
  const report = await runQA({ projectDir, manifest, videoPath: video, config: loadConfig() });
  console.log(`QA ${report.ok ? 'PASSED' : 'FAILED'}: ${report.reportJson}`);
  for (const issue of report.issues) console.log(`  [${issue.severity}] ${issue.code}: ${issue.message}`);
  if (flags.json) console.log(JSON.stringify(report, null, 2));
  return report.ok ? 0 : 1;
}

async function cmdPreview(positional, flags) {
  const name = positional[0];
  if (!name) throw new Error('preview: project name required');
  const projectDir = projectDirOf(name);
  const manifest = loadManifest(projectDir, { expectedId: path.basename(projectDir) });
  const scenes = listOf(flags.scene);
  const results = await renderPreviews(projectDir, manifest, {
    scenes,
    frames: flags.frames,
    scale: flags.scale !== undefined ? Number(flags.scale) : 50,
    samples: flags.samples !== undefined ? Number(flags.samples) : 8,
    engine: flags.engine ? String(flags.engine) : null,
    config: loadConfig(),
    onLog: (m) => {
      if (!flags.json) console.log(m);
    },
  });
  if (flags.json) console.log(JSON.stringify(results, null, 2));
  else console.log('LOOKDEV: посмотрите лист(ы) через read и заполните REVIEW.md (art-direction) до полного рендера.');
  return 0;
}

async function cmdAsset(_positional, flags) {
  if (!flags.prompt) throw new Error('asset: --prompt="..." is required');
  const provider = String(flags.provider || 'local-procedural');
  const prompt = String(flags.prompt);
  const seed = flags.seed !== undefined ? Number(flags.seed) : undefined;
  const width = flags.width !== undefined ? Number(flags.width) : 1280;
  const height = flags.height !== undefined ? Number(flags.height) : 720;
  const style = String(flags.style || 'auto');
  let outPath = flags.out ? path.resolve(process.cwd(), String(flags.out)) : null;
  if (!outPath) {
    const slug = prompt
      .toLowerCase()
      .replace(/[^a-z0-9а-яё]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'asset';
    outPath = path.join(TOOLS_DIR, 'assets', 'generated', `${slug}.png`);
  }
  const req = { prompt, outPath, width, height, seed, style };
  if (flags.size) req.size = String(flags.size);
  if (flags.model) req.model = String(flags.model);
  const result = await generateAsset({ provider, ...req }, loadConfig());
  if (flags.json) console.log(JSON.stringify(result, null, 2));
  else console.log(`Asset generated (${provider}${result.cached ? ', cached' : ''}): ${path.relative(ROOT, result.path)}`);
  return 0;
}

async function cmdEngines(flags) {
  const list = [];
  for (const provider of Object.values(assetProviders)) {
    list.push(await provider.health(loadConfig()));
  }
  if (flags.json) console.log(JSON.stringify(list, null, 2));
  else {
    for (const p of list) {
      console.log(`${p.ok ? '[OK]  ' : '[--]  '}${p.id.padEnd(20)} ${p.reason || p.status || 'ready'}`);
    }
  }
  return 0;
}

function cmdList() {
  const projectsDir = path.join(ROOT, 'projects');
  const names = fs
    .readdirSync(projectsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
    .map((e) => e.name)
    .sort();
  for (const name of names) {
    const dir = path.join(projectsDir, name);
    const marks = [];
    if (fs.existsSync(path.join(dir, 'manifest.json'))) marks.push('manifest');
    if (fs.existsSync(path.join(dir, 'project.json'))) marks.push('remotion-config');
    if (fs.existsSync(path.join(dir, 'exports'))) {
      const exports = fs.readdirSync(path.join(dir, 'exports')).filter((f) => f.endsWith('.mp4'));
      if (exports.length) marks.push(`exports:${exports.length}`);
    }
    if (fs.existsSync(path.join(dir, 'out'))) {
      const out = fs.readdirSync(path.join(dir, 'out')).filter((f) => f.endsWith('.mp4'));
      if (out.length) marks.push(`out:${out.length}`);
    }
    console.log(`${name.padEnd(22)} ${marks.join(', ')}`);
  }
  return 0;
}

const { positional, flags } = parseArgv(process.argv.slice(2));
const command = positional.shift();
const commands = {
  doctor: () => cmdDoctor(flags),
  plan: () => cmdPlan(positional, flags),
  render: () => cmdRender(positional, flags),
  status: () => cmdStatus(positional, flags),
  qa: () => cmdQa(positional, flags),
  preview: () => cmdPreview(positional, flags),
  asset: () => cmdAsset(positional, flags),
  engines: () => cmdEngines(flags),
  list: async () => cmdList(),
  help: async () => {
    console.log(help());
    return 0;
  },
};

if (!command || command === '--help' || command === '-h') {
  console.log(help());
  process.exit(0);
}
const fn = commands[command];
if (!fn) {
  console.error(`Unknown command: ${command}\n`);
  console.error(help());
  process.exit(2);
}
try {
  const code = await fn();
  process.exit(code ?? 0);
} catch (err) {
  console.error(`Error: ${err.message}`);
  if (process.env.KINETICA_DEBUG) console.error(err.stack);
  process.exit(2);
}
