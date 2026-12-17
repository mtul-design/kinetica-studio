// Detached worker process for `kinetica render <project> --detach`.
import fs from 'node:fs';
import path from 'node:path';
import { runProject } from '../core/pipeline.mjs';
import { JobStore } from '../core/job.mjs';
import { ROOT } from '../core/tools.mjs';

function parseArgs(argv) {
  const opts = { scenes: null, force: false, forceScenes: [], maxAttempts: null, jobId: null, assemble: true };
  const valueFlags = new Set(['scene', 'scene-force', 'max-attempts', 'job-id']);
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      positional.push(a);
      continue;
    }
    let k;
    let v = 'true';
    const eq = a.indexOf('=');
    if (eq !== -1) {
      k = a.slice(2, eq);
      v = a.slice(eq + 1);
    } else {
      k = a.slice(2);
      if (valueFlags.has(k) && i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        v = argv[i + 1];
        i += 1;
      }
    }
    if (k === 'scene') opts.scenes = (opts.scenes ?? []).concat(v.split(',').filter(Boolean));
    else if (k === 'force') opts.force = v !== 'false';
    else if (k === 'scene-force') opts.forceScenes.push(...v.split(',').filter(Boolean));
    else if (k === 'max-attempts') opts.maxAttempts = Number(v);
    else if (k === 'job-id') opts.jobId = v;
    else if (k === 'assemble') opts.assemble = v !== 'false';
  }
  return { name: positional[0], opts };
}

const { name, opts } = parseArgs(process.argv.slice(2));
function resolveProjectDir(input) {
  if (!input) return null;
  const direct = path.resolve(process.cwd(), input);
  if (fs.existsSync(path.join(direct, 'manifest.json'))) return direct;
  if (path.isAbsolute(input)) return input;
  return path.join(ROOT, 'projects', input);
}
const projectDir = resolveProjectDir(name);

try {
  if (!name || !projectDir) throw new Error('worker: project name required');
  if (!opts.jobId) throw new Error('worker: --job-id required');
  const job = await runProject(projectDir, opts);
  process.exit(job.status === 'succeeded' ? 0 : 1);
} catch (err) {
  try {
    if (projectDir && opts.jobId) {
      const store = JobStore.open(projectDir, opts.jobId);
      store.job.status = 'failed';
      store.job.error = err.message;
      store.job.finishedAt = new Date().toISOString();
      store.job.current = null;
      store.update(() => {});
    }
  } catch {}
  console.error(err?.stack || err);
  process.exit(1);
}
