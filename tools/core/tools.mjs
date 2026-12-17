// Tool discovery and subprocess helpers shared by the CLI and engine adapters.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Layout: <root>/tools = studio (this file lives in tools/core), <root>/projects = local projects.
export const TOOLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(TOOLS_DIR, '..');
export const CONFIG_PATH = path.join(TOOLS_DIR, 'config', 'studio.config.json');

/** Project-local public/ wins; otherwise shared stock assets from tools/public. */
export function resolvePublicDir(projectDir) {
  const own = projectDir ? path.join(projectDir, 'public') : null;
  return own && fs.existsSync(own) ? own : path.join(TOOLS_DIR, 'public');
}

export function loadConfig() {
  const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
  return JSON.parse(raw);
}

function isFile(p) {
  try {
    return Boolean(p) && fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function where(cmd) {
  const res = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', [cmd], {
    encoding: 'utf8',
    windowsHide: true,
  });
  if (res.status !== 0) return null;
  return res.stdout
    .split(/\r?\n/)
    .map((s) => s.trim())
    .find(Boolean) || null;
}

const ENV_KEYS = {
  blender: ['BLENDER_PATH'],
  ffmpeg: ['FFMPEG_PATH'],
  ffprobe: ['FFPROBE_PATH'],
  python: ['PYTHON_PATH', 'PYTHON'],
  node: ['STUDIO_NODE_PATH'],
};

function platformCandidates(name, configured) {
  const out = [];
  if (name === 'blender') {
    if (configured && path.isAbsolute(configured)) out.push(configured);
    out.push('W:\\program files\\blender\\blender.exe');
    for (const base of ['C:\\Program Files\\Blender Foundation', 'C:\\Program Files (x86)\\Blender Foundation']) {
      if (fs.existsSync(base)) {
        for (const dir of fs.readdirSync(base)) {
          const exe = path.join(base, dir, 'blender.exe');
          if (isFile(exe)) out.push(exe);
        }
      }
    }
  } else if (name === 'python') {
    if (configured) out.push(configured);
    out.push(process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', 'Python', 'Python312', 'python.exe'));
  } else if (name === 'ffmpeg' || name === 'ffprobe') {
    if (configured) out.push(configured);
    // FFmpeg is usually on PATH; also probe next to a configured ffmpeg binary.
    const configuredFfmpeg = loadConfig().tools?.ffmpeg;
    if (configuredFfmpeg && path.isAbsolute(configuredFfmpeg)) {
      out.push(path.join(path.dirname(configuredFfmpeg), `${name}.exe`));
    }
  }
  return out.filter(Boolean);
}

export function resolveTool(name, config = loadConfig()) {
  const envKeys = ENV_KEYS[name] ?? [];
  for (const key of envKeys) {
    const value = process.env[key];
    if (value && isFile(value)) return { name, path: value, found: true, source: `env:${key}` };
  }
  const configured = config.tools?.[name];
  const candidates = [];
  if (name === 'node') {
    candidates.push(process.execPath);
  }
  if (configured) {
    if (path.isAbsolute(configured) || configured.includes('/') || configured.includes('\\')) {
      candidates.push(path.isAbsolute(configured) ? configured : path.join(TOOLS_DIR, configured));
    } else {
      const found = where(configured);
      if (found) return { name, path: found, found: true, source: `config:which(${configured})` };
    }
  }
  if (name !== 'node' || !isFile(process.execPath)) {
    const defaultName = name === 'ffprobe' ? 'ffprobe' : name;
    const found = where(defaultName);
    if (found) return { name, path: found, found: true, source: `PATH:${defaultName}` };
  }
  candidates.push(...platformCandidates(name, configured));
  for (const candidate of candidates) {
    if (isFile(candidate)) return { name, path: candidate, found: true, source: 'candidate' };
  }
  return { name, path: null, found: false, source: 'not-found' };
}

/**
 * Spawn a process asynchronously. Resolves with exit code even on non-zero exits;
 * rejects only if the process could not be started or timed out.
 */
export function runProcess(command, args = [], opts = {}) {
  const {
    cwd = ROOT,
    env = {},
    onLine = null,
    timeoutMs = 0,
    maxBuffer = 64 * 1024,
    stdin = null,
  } = opts;

  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(command, args, {
        cwd,
        env: { ...process.env, ...env },
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (err) {
      reject(err);
      return;
    }
    let stdout = '';
    let stderr = '';
    let stderrAll = '';
    let timedOut = false;
    let lineBufOut = '';
    let lineBufErr = '';
    let timer = null;

    const push = (chunk, isErr) => {
      const text = chunk.toString('utf8');
      if (isErr) {
        stderrAll = (stderrAll + text).slice(-200_000);
        stderr = (stderr + text).slice(-maxBuffer);
      } else {
        stdout = (stdout + text).slice(-maxBuffer);
      }
      if (!onLine) return;
      const buf = (isErr ? lineBufErr : lineBufOut) + text;
      const parts = buf.split(/\r?\n/);
      const rest = parts.pop() ?? '';
      if (isErr) lineBufErr = rest;
      else lineBufOut = rest;
      for (const line of parts) {
        if (line.length) {
          try {
            onLine(line, isErr);
          } catch {
            // Progress callbacks must never crash the render.
          }
        }
      }
    };

    child.stdout.on('data', (c) => push(c, false));
    child.stderr.on('data', (c) => push(c, true));
    child.on('error', (err) => {
      if (timer) clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code, signal) => {
      if (timer) clearTimeout(timer);
      const result = { code: code ?? -1, signal: signal ?? null, stdout, stderr: stderrAll, timedOut };
      if (timedOut) {
        const err = new Error(`Process timed out after ${timeoutMs} ms: ${command}`);
        err.result = result;
        reject(err);
      } else {
        resolve(result);
      }
    });

    if (stdin !== null) {
      child.stdin.write(stdin);
      child.stdin.end();
    } else {
      child.stdin.end();
    }

    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        try {
          if (process.platform === 'win32') {
            spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
          } else {
            child.kill('SIGKILL');
          }
        } catch {
          // ignore
        }
      }, timeoutMs);
    }
  });
}

export function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function hashFiles(files) {
  const h = crypto.createHash('sha256');
  for (const file of [...files].sort()) {
    h.update(path.relative(ROOT, file).replace(/\\/g, '/'));
    h.update('\0');
    if (fs.existsSync(file)) h.update(fs.readFileSync(file));
    h.update('\0');
  }
  return h.digest('hex');
}

export function listFilesRecursive(dir, predicate = () => true) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        if (['node_modules', 'public', 'jobs', 'renders', 'exports', 'previews', 'qa_reports', 'logs', '.git'].includes(entry.name)) continue;
        walk(full);
      } else if (predicate(full)) {
        out.push(full);
      }
    }
  };
  walk(dir);
  return out;
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function writeJsonAtomic(file, data) {
  ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, file);
}

export function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

export function timestampSlug(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}-${String(date.getMilliseconds()).padStart(3, '0')}`;
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '?';
  const s = Math.round(seconds * 10) / 10;
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${Math.round((s - m * 60) * 10) / 10}s`;
}
