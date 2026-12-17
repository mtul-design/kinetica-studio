// Deterministic Director planner: turns a natural-language brief into a MotionSpec manifest
// and picks the best engine per scene (Blender for 3D/physics/materials, Remotion for 2D/UI/type/data).
import { validateManifest, ID_RE } from './motion_spec/index.mjs';

const BLENDER_HINTS = [
  /\b3d\b/i,
  /3д/i,
  /blender/i,
  /бл[еэ]ндер/i,
  /объ[её]мн/i,
  /геометр/i,
  /geometry/i,
  /частиц/i,
  /particles?/i,
  /физик/i,
  /physics/i,
  /стекл/i,
  /glass/i,
  /liquid/i,
  /жидкост/i,
  /шейдер/i,
  /shader/i,
  /металл/i,
  /metal(lic)?/i,
  /тор(ус|ы)/i,
  /torus/i,
  /mesh/i,
  /сетк[аи] 3/i,
  /камер/i,
  /camera/i,
  /свет(ом|овой)?\b/i,
  /lighting/i,
  /кинематограф/i,
  /cinematic/i,
  /render(?!ing).*(3d|blend)/i,
  /куб|сфер[аы]|цилиндр|cube|sphere|cylinder/i,
  /материал/i,
  /material/i,
];

const REMOTION_HINTS = [
  /\b2d\b/i,
  /2д/i,
  /remotion/i,
  /типограф/i,
  /typograph/i,
  /кинетическ/i,
  /kinetic/i,
  /\bтекст/i,
  /\btext/i,
  /\bui\b/i,
  /интерфейс/i,
  /interface/i,
  /инфографик/i,
  /infographic/i,
  /график/i,
  /chart/i,
  /статистик/i,
  /statistic/i,
  /данн/i,
  /data/i,
  /dashboard/i,
  /дашборд/i,
  /логотип/i,
  /logo/i,
  /иконк/i,
  /icon/i,
  /app\b/i,
  /приложен/i,
  /карточк/i,
  /card/i,
  /сч[её]тчик/i,
  /counter/i,
];

export function detectEngine(text) {
  const blender = BLENDER_HINTS.reduce((n, re) => n + (re.test(text) ? 1 : 0), 0);
  const remotion = REMOTION_HINTS.reduce((n, re) => n + (re.test(text) ? 1 : 0), 0);
  // Explicit 3D/material/physics cues are decisive; otherwise default to Remotion for text/UI/data.
  if (blender > 0 && blender >= remotion) return 'blender';
  if (remotion > 0) return 'remotion';
  return 'remotion';
}

function parseSeconds(text) {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(?:сек(?:унд[аы]?)?|seconds?|secs?|s\b|с\b)/i);
  return m ? Number(m[1].replace(',', '.')) : null;
}

function splitClauses(brief) {
  const text = String(brief).replace(/(?=(?:сцена|scene|шот|shot)\s*\d+\s*[:.\-—])/gi, '\n');
  return text
    .split(/[\n;]+|(?<=[.!?])\s+/)
    .map((s) => s.replace(/^[\s\-•*]+/, '').replace(/[.!?]+$/, '').trim())
    .filter((s) => s.length > 1);
}

function titleCase(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Analyze a brief and produce a MotionSpec manifest skeleton.
 * @param {{brief: string, id: string, title?: string, width?: number, height?: number, fps?: number,
 *          durationSeconds?: number, vertical?: boolean}} input
 */
export function planFromBrief(input) {
  const brief = String(input.brief ?? '').trim();
  if (!brief) throw new Error('Director: brief is required');
  const id = input.id;
  if (!id || !ID_RE.test(id)) throw new Error('Director: project id must match /^[a-z0-9][a-z0-9_-]*$/');
  const fps = Number(input.fps ?? 30);
  if (!Number.isInteger(fps) || fps <= 0) throw new Error('Director: fps must be a positive integer');
  const vertical = input.vertical === true || (input.width && input.height && input.height > input.width);
  const width = Number(input.width ?? (vertical ? 1080 : 1920));
  const height = Number(input.height ?? (vertical ? 1920 : 1080));
  const totalSeconds = Number(input.durationSeconds ?? parseSeconds(brief) ?? 15);
  if (!(totalSeconds > 0)) throw new Error('Director: duration must be > 0');

  const clauses = splitClauses(brief);
  const items = (clauses.length ? clauses : [brief]).map((text, i) => ({
    index: i,
    text,
    engine: detectEngine(text),
    explicitSeconds: parseSeconds(text),
  }));

  const totalFrames = Math.max(1, Math.round(totalSeconds * fps));
  const allExplicit = items.every((it) => it.explicitSeconds !== null && it.explicitSeconds > 0);
  const explicitFrames = items.map((it) => (it.explicitSeconds ? Math.max(1, Math.round(it.explicitSeconds * fps)) : null));
  let frames;
  if (allExplicit) {
    frames = explicitFrames;
  } else {
    const explicitSum = explicitFrames.reduce((s, f) => s + (f ?? 0), 0);
    const unspecified = explicitFrames.filter((f) => f === null).length;
    const remaining = Math.max(unspecified, totalFrames - explicitSum);
    const base = Math.floor(remaining / unspecified);
    let extra = remaining - base * unspecified;
    frames = explicitFrames.map((f) => {
      if (f !== null) return f;
      const value = base + (extra > 0 ? 1 : 0);
      if (extra > 0) extra -= 1;
      return Math.max(1, value);
    });
  }

  const scenes = items.map((it, i) => {
    const sceneId = `scene-${String(i + 1).padStart(2, '0')}-${it.engine}`;
    const base = {
      id: sceneId,
      title: it.text.length > 120 ? `${it.text.slice(0, 117)}...` : it.text,
      engine: it.engine,
      durationFrames: frames[i],
      settings: {},
    };
    if (it.engine === 'blender') {
      return { ...base, source: `source/blender/scene_${String(i + 1).padStart(2, '0')}.py` };
    }
    return {
      ...base,
      entry: 'source/remotion/index.tsx',
      composition: titleCase(`scene-${i + 1}`).replace(/-/g, ''),
      startFrame: 0,
    };
  });

  // Validate the manifest shape without requiring source files to exist yet.
  return validateManifest({
    version: 1,
    id,
    title: input.title || `Kinetica plan: ${brief.slice(0, 60)}`,
    format: { width, height, fps },
    output: `exports/${id}.mp4`,
    maxSceneAttempts: 2,
    scenes,
  });
}

export function describePlan(manifest) {
  const lines = [];
  lines.push(`Plan for ${manifest.id} (${manifest.format.width}x${manifest.format.height} @${manifest.format.fps}fps)`);
  let frame = 0;
  for (const s of manifest.scenes) {
    const start = frame / manifest.format.fps;
    frame += s.durationFrames;
    const end = frame / manifest.format.fps;
    lines.push(`  ${String(s.id).padEnd(24)} ${s.engine.padEnd(8)} ${start.toFixed(2)}s..${end.toFixed(2)}s (${s.durationFrames} frames) — ${s.title ?? ''}`);
  }
  lines.push(`  total: ${frame} frames = ${(frame / manifest.format.fps).toFixed(2)}s`);
  return lines.join('\n');
}
