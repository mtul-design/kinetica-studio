// File-based asynchronous job store. One JSON file per job survives crashes/restarts.
import fs from 'node:fs';
import path from 'node:path';
import { ensureDir, readJson, timestampSlug, writeJsonAtomic } from './tools.mjs';
import { totalFrames } from './motion_spec/index.mjs';

export class JobStore {
  constructor(projectDir, job) {
    this.projectDir = projectDir;
    this.jobsDir = path.join(projectDir, 'jobs');
    this.job = job;
    this._lastSave = 0;
  }

  static jobsDir(projectDir) {
    return path.join(projectDir, 'jobs');
  }

  static newJobId() {
    return `job-${timestampSlug()}`;
  }

  static create(projectDir, { manifest, options = {}, jobId = null, status = 'queued' }) {
    const id = jobId || JobStore.newJobId();
    const now = new Date().toISOString();
    const job = {
      id,
      projectId: manifest.id,
      title: manifest.title || manifest.id,
      status,
      createdAt: now,
      startedAt: null,
      finishedAt: null,
      options,
      totalFrames: totalFrames(manifest),
      completedFrames: 0,
      progress: 0,
      current: null,
      scenes: Object.fromEntries(
        manifest.scenes.map((s) => [
          s.id,
          {
            id: s.id,
            engine: s.engine,
            durationFrames: s.durationFrames,
            status: 'pending',
            attempts: 0,
            cached: false,
            framesDone: 0,
            clip: null,
            error: null,
            startedAt: null,
            finishedAt: null,
            qa: null,
          },
        ])
      ),
      events: [],
      output: null,
      qaReport: null,
      error: null,
    };
    const store = new JobStore(projectDir, job);
    ensureDir(path.join(projectDir, 'jobs'));
    store.save(true);
    return store;
  }

  static open(projectDir, jobId) {
    const file = path.join(JobStore.jobsDir(projectDir), `${jobId}.json`);
    const job = readJson(file, null);
    if (!job) throw new Error(`Job not found: ${jobId}`);
    return new JobStore(projectDir, job);
  }

  static list(projectDir) {
    const dir = JobStore.jobsDir(projectDir);
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        const full = path.join(dir, f);
        const job = readJson(full, null);
        return job ? { ...job, _mtime: fs.statSync(full).mtimeMs } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b._mtime - a._mtime);
  }

  static latest(projectDir) {
    const jobs = JobStore.list(projectDir);
    if (!jobs.length) return null;
    return JobStore.open(projectDir, jobs[0].id);
  }

  get file() {
    return path.join(this.jobsDir, `${this.job.id}.json`);
  }

  save(force = false) {
    const now = Date.now();
    if (!force && now - this._lastSave < 180) return;
    this._lastSave = now;
    writeJsonAtomic(this.file, this.job);
  }

  event(type, message, extra = {}) {
    const ev = { time: new Date().toISOString(), type, message, ...extra };
    this.job.events.push(ev);
    if (this.job.events.length > 1000) this.job.events = this.job.events.slice(-800);
    if (type === 'error') console.error(`[${this.job.id}] ${message}`);
    else console.log(`[${this.job.id}] ${message}`);
    this.save(true);
    return ev;
  }

  update(fn, force = true) {
    fn(this.job);
    this.save(force);
  }

  recomputeProgress(manifest) {
    let done = 0;
    let total = 0;
    for (const scene of manifest.scenes) {
      total += scene.durationFrames;
      const st = this.job.scenes[scene.id];
      if (!st) continue;
      if (st.status === 'succeeded') done += scene.durationFrames;
      else if (st.status === 'running') done += Math.max(0, Math.min(scene.durationFrames, st.framesDone ?? 0));
    }
    this.job.totalFrames = total;
    this.job.completedFrames = Math.min(total, done);
    this.job.progress = total > 0 ? Math.min(1, done / total) : 0;
    this.save(false);
  }

  setCurrent(sceneId, stage, extra = {}) {
    this.job.current = { sceneId, stage, ...extra };
    this.save(false);
  }

  static summary(job) {
    const scenes = Object.values(job.scenes)
      .map(
        (s) =>
          `  ${s.status.padEnd(9)} ${s.id.padEnd(22)} ${s.cached ? 'cached' : `attempts=${s.attempts}`} ${(s.framesDone / Math.max(1, s.durationFrames) * 100).toFixed(0)}%${s.error ? ` — ${s.error}` : ''}`
      )
      .join('\n');
    return [
      `Job ${job.id} [${job.status}] ${job.projectId}`,
      `Progress: ${(job.progress * 100).toFixed(1)}% (${job.completedFrames}/${job.totalFrames} frames)${job.current ? ` — ${job.current.stage}${job.current.sceneId ? ` (${job.current.sceneId})` : ''}` : ''}`,
      scenes,
      job.output ? `Output: ${job.output}` : null,
      job.qaReport ? `QA report: ${job.qaReport}` : null,
      job.error ? `Error: ${job.error}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  }
}
