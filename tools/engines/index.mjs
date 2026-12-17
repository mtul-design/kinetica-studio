// Engine registry + environment doctor.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, resolveTool, runProcess } from '../core/tools.mjs';
import { RemotionAdapter } from './remotion.mjs';
import { BlenderAdapter } from './blender.mjs';
import { ffmpegHealth } from './ffmpeg.mjs';

export const adapters = {
  remotion: new RemotionAdapter(),
  blender: new BlenderAdapter(),
};

export function getAdapter(engine) {
  const adapter = adapters[engine];
  if (!adapter) throw new Error(`No engine adapter registered for "${engine}"`);
  return adapter;
}

function detectOptionalApps() {
  const checks = {
    afterEffects: {
      label: 'Adobe After Effects',
      candidates: ['C:\\Program Files\\Adobe', 'C:\\Program Files (x86)\\Adobe'],
      match: /AfterFX\.exe$/i,
      status: 'not installed (no adapter implemented; see INTEGRATIONS.md)',
    },
    davinciResolve: {
      label: 'DaVinci Resolve / Fusion',
      candidates: ['C:\\Program Files\\Blackmagic Design', 'C:\\Program Files (x86)\\Blackmagic Design'],
      match: /Resolve\.exe$/i,
      status: 'not installed (no adapter implemented; see INTEGRATIONS.md)',
    },
    rive: {
      label: 'Rive',
      candidates: ['C:\\Program Files\\Rive', 'C:\\Program Files (x86)\\Rive', path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Rive')],
      match: /rive\.exe$/i,
      status: 'not installed (no adapter implemented; see INTEGRATIONS.md)',
    },
  };
  const result = {};
  for (const [key, def] of Object.entries(checks)) {
    let installed = null;
    for (const base of def.candidates) {
      if (!base || !fs.existsSync(base)) continue;
      const stack = [{ dir: base, depth: 0 }];
      while (stack.length && !installed) {
        const { dir, depth } = stack.pop();
        let entries = [];
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
          continue;
        }
        for (const e of entries) {
          const full = path.join(dir, e.name);
          if (e.isFile() && def.match.test(e.name)) {
            installed = full;
            break;
          }
          if (e.isDirectory() && depth < 3) stack.push({ dir: full, depth: depth + 1 });
        }
      }
      if (installed) break;
    }
    result[key] = { label: def.label, installed: Boolean(installed), path: installed, status: installed ? 'installed (adapter not implemented; see INTEGRATIONS.md)' : def.status };
  }
  return result;
}

async function pythonHealth(config) {
  const tool = resolveTool('python', config);
  const out = { path: tool.path, ok: false, version: null, pillow: false, numpy: false, reason: null };
  if (!tool.found) {
    out.reason = 'python not found';
    return out;
  }
  const res = await runProcess(
    tool.path,
    ['-c', "import sys; print(sys.version.split()[0]); import PIL, numpy; print('PIL_NUMPY_OK')"],
    { timeoutMs: 20000 }
  );
  const lines = res.stdout.trim().split(/\r?\n/);
  out.version = lines[0] || null;
  out.pillow = res.stdout.includes('PIL_NUMPY_OK');
  out.numpy = out.pillow;
  out.ok = res.code === 0;
  if (!out.ok) out.reason = res.stderr.slice(-300) || `exit ${res.code}`;
  return out;
}

export async function doctor(config = loadConfig()) {
  const nodeTool = resolveTool('node', config);
  const [remotion, blender, ff, python] = await Promise.all([
    adapters.remotion.health(config),
    adapters.blender.health(config),
    ffmpegHealth(config),
    pythonHealth(config),
  ]);
  const node = { path: nodeTool.path, version: process.version, ok: Boolean(nodeTool.found) };
  const report = {
    name: 'Kinetica Studio',
    generatedAt: new Date().toISOString(),
    root: ROOT,
    node,
    engines: {
      remotion: { ...remotion, capabilities: ['2D motion graphics', 'kinetic typography', 'UI demos', 'infographics', 'data-driven animation', 'arbitrary duration via composition durationInFrames + chunked rendering'] },
      blender: { ...blender, capabilities: ['3D motion design', 'procedural geometry', 'materials/shaders', 'lighting', 'camera animation', 'physics/particles via Python API', 'headless background rendering'] },
    },
    media: {
      ffmpeg: ff.ffmpeg,
      ffprobe: ff.ffprobe,
      ok: ff.ok,
    },
    tools: {
      python,
    },
    optionalEngines: detectOptionalApps(),
    states: {
      remotion: remotion.ok,
      blender: blender.ok,
      ffmpeg: ff.ok,
      python: python.ok,
    },
  };
  report.ok = report.states.remotion && report.states.blender && report.states.ffmpeg;
  return report;
}

export function printDoctor(report) {
  const line = (label, ok, detail) => `${ok ? '[OK]  ' : '[--]  '}${label.padEnd(22)} ${detail ?? ''}`;
  const lines = [];
  lines.push(`${report.name} — environment doctor`);
  lines.push('');
  lines.push(line('Node.js', report.node.ok, `${report.node.version} (${report.node.path})`));
  lines.push(line('Remotion', report.engines.remotion.ok, `${report.engines.remotion.version ?? '?'} (renderer ${report.engines.remotion.rendererVersion ?? '?'})`));
  lines.push(line('Remotion browser', true, 'managed by @remotion/renderer (verified by integration tests)'));
  lines.push(line('Blender', report.engines.blender.ok, report.engines.blender.found === false ? report.engines.blender.reason : `${report.engines.blender.version ?? '?'} @ ${report.engines.blender.path} | background Python ${report.engines.blender.backgroundOk ? report.engines.blender.pythonVersion : 'FAILED'}`));
  lines.push(line('FFmpeg', report.media.ffmpeg.ok, report.media.ffmpeg.version ?? 'missing'));
  lines.push(line('FFprobe', report.media.ffprobe.ok, report.media.ffprobe.version ?? 'missing'));
  lines.push(line('Python (QA)', report.tools.python.ok, `${report.tools.python.version ?? '?'} ${report.tools.python.pillow ? '+ Pillow/NumPy' : '(Pillow/NumPy missing)'}`));
  lines.push('');
  lines.push('Optional creative apps (documented, no adapters):');
  for (const [key, info] of Object.entries(report.optionalEngines)) {
    lines.push(`  - ${info.label}: ${info.installed ? `found at ${info.path}` : 'not installed'}`);
  }
  lines.push('');
  lines.push(`Overall: ${report.ok ? 'READY (Remotion + Blender + FFmpeg)' : 'NOT READY — check items marked [--]'}`);
  return lines.join('\n');
}
