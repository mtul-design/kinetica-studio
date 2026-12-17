// MotionSpec — the single project contract shared by the Director, pipeline and engine adapters.
// v1 validates the unified production manifest (`projects/<id>/manifest.json`).
import fs from 'node:fs';
import path from 'node:path';

export const SCHEMA_VERSION = 1;
export const ENGINES = ['remotion', 'blender'];
export const ID_RE = /^[a-z0-9][a-z0-9_-]*$/;

export class ManifestError extends Error {
  constructor(errors) {
    super(`Invalid MotionSpec manifest:\n - ${errors.join('\n - ')}`);
    this.name = 'ManifestError';
    this.errors = errors;
  }
}

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isPosInt(v) {
  return Number.isInteger(v) && v > 0;
}

/** Migrate older manifest versions to the current schema. Unknown future versions are rejected. */
export function migrateManifest(manifest) {
  if (!isObj(manifest)) return manifest;
  const version = manifest.version ?? 0;
  if (version === 0) {
    return { ...manifest, version: SCHEMA_VERSION };
  }
  return manifest;
}

/**
 * Validate and normalize a MotionSpec manifest.
 * @param {object} manifest raw manifest object
 * @param {{projectDir?: string, expectedId?: string}} [opts]
 * @returns {object} normalized manifest (does not mutate input)
 */
export function validateManifest(manifest, opts = {}) {
  const errors = [];
  const warnings = [];
  const m = migrateManifest(manifest);
  if (!isObj(m)) {
    throw new ManifestError(['manifest must be a JSON object']);
  }
  if (m.version !== SCHEMA_VERSION) errors.push(`version must be ${SCHEMA_VERSION} (got ${JSON.stringify(m.version)})`);
  if (typeof m.id !== 'string' || !ID_RE.test(m.id)) {
    errors.push('id must match /^[a-z0-9][a-z0-9_-]*$/');
  } else if (opts.expectedId && m.id !== opts.expectedId) {
    errors.push(`id "${m.id}" does not match project directory "${opts.expectedId}"`);
  }
  if (m.title !== undefined && typeof m.title !== 'string') errors.push('title must be a string');

  const fmt = m.format;
  if (!isObj(fmt)) {
    errors.push('format {width, height, fps} is required');
  } else {
    if (!isPosInt(fmt.width) || fmt.width % 2 !== 0) errors.push('format.width must be a positive even integer');
    if (!isPosInt(fmt.height) || fmt.height % 2 !== 0) errors.push('format.height must be a positive even integer');
    if (!isPosInt(fmt.fps) || fmt.fps > 240) errors.push('format.fps must be an integer between 1 and 240');
  }

  if (m.output !== undefined) {
    if (typeof m.output !== 'string' || !m.output.trim()) errors.push('output must be a non-empty relative path');
    else if (path.isAbsolute(m.output) || m.output.split(/[\\/]/).includes('..')) errors.push('output must stay inside the project directory');
  } else if (typeof m.id === 'string') {
    m.output = `exports/${m.id}.mp4`;
  }

  if (m.maxSceneAttempts !== undefined && (!isPosInt(m.maxSceneAttempts) || m.maxSceneAttempts > 20)) {
    errors.push('maxSceneAttempts must be an integer between 1 and 20');
  }

  if (m.audio !== undefined && m.audio !== null) {
    if (!isObj(m.audio) || typeof m.audio.file !== 'string' || !m.audio.file.trim()) {
      errors.push('audio.file is required when audio is set');
    } else if (opts.projectDir && !fs.existsSync(path.resolve(opts.projectDir, m.audio.file))) {
      errors.push(`audio file not found: ${m.audio.file}`);
    }
    if (isObj(m.audio)) {
      if (m.audio.volume !== undefined && (typeof m.audio.volume !== 'number' || m.audio.volume < 0 || m.audio.volume > 4)) {
        errors.push('audio.volume must be between 0 and 4');
      }
      if (m.audio.loop !== undefined && typeof m.audio.loop !== 'boolean') errors.push('audio.loop must be boolean');
      if (m.audio.fadeOutSeconds !== undefined && (typeof m.audio.fadeOutSeconds !== 'number' || m.audio.fadeOutSeconds < 0)) {
        errors.push('audio.fadeOutSeconds must be >= 0');
      }
    }
  }

  if (m.scenes === undefined) {
    errors.push('scenes[] is required');
  } else if (!Array.isArray(m.scenes) || m.scenes.length === 0) {
    errors.push('scenes must be a non-empty array');
  } else {
    const ids = new Set();
    const fps = isPosInt(fmt?.fps) ? fmt.fps : 1;
    m.scenes = m.scenes.map((scene, i) => {
      const at = `scenes[${i}]`;
      if (!isObj(scene)) {
        errors.push(`${at} must be an object`);
        return scene;
      }
      const s = { ...scene };
      if (typeof s.id !== 'string' || !ID_RE.test(s.id)) errors.push(`${at}.id must match /^[a-z0-9][a-z0-9_-]*$/`);
      else if (ids.has(s.id)) errors.push(`${at}.id "${s.id}" is duplicated`);
      else ids.add(s.id);
      if (!ENGINES.includes(s.engine)) errors.push(`${at}.engine must be one of: ${ENGINES.join(', ')}`);

      if (s.durationFrames !== undefined) {
        if (!isPosInt(s.durationFrames)) errors.push(`${at}.durationFrames must be a positive integer`);
      } else if (s.durationSeconds !== undefined) {
        if (typeof s.durationSeconds !== 'number' || !(s.durationSeconds > 0)) errors.push(`${at}.durationSeconds must be > 0`);
        else s.durationFrames = Math.round(s.durationSeconds * fps);
      } else {
        errors.push(`${at} needs durationFrames or durationSeconds`);
      }

      if (s.settings !== undefined && !isObj(s.settings)) errors.push(`${at}.settings must be an object`);
      if (s.retries !== undefined && (!Number.isInteger(s.retries) || s.retries < 0 || s.retries > 10)) {
        errors.push(`${at}.retries must be an integer between 0 and 10`);
      }
      s.settings = isObj(s.settings) ? { ...s.settings } : {};

      if (s.engine === 'remotion') {
        if (typeof s.entry !== 'string' || !s.entry.trim()) errors.push(`${at}.entry is required for remotion scenes`);
        else if (path.isAbsolute(s.entry) || s.entry.split(/[\\/]/).includes('..')) errors.push(`${at}.entry must be relative to the project`);
        else if (opts.projectDir && !fs.existsSync(path.resolve(opts.projectDir, s.entry))) errors.push(`${at}.entry not found: ${s.entry}`);
        if (typeof s.composition !== 'string' || !/^[A-Za-z0-9-]+$/.test(s.composition)) {
          errors.push(`${at}.composition is required and may only contain letters, digits and hyphens`);
        }
        if (s.startFrame !== undefined && (!Number.isInteger(s.startFrame) || s.startFrame < 0)) {
          errors.push(`${at}.startFrame must be an integer >= 0`);
        } else {
          s.startFrame = s.startFrame ?? 0;
        }
      } else if (s.engine === 'blender') {
        if (typeof s.source !== 'string' || !s.source.trim()) errors.push(`${at}.source is required for blender scenes`);
        else if (path.isAbsolute(s.source) || s.source.split(/[\\/]/).includes('..')) errors.push(`${at}.source must be relative to the project`);
        else if (!s.source.toLowerCase().endsWith('.py')) errors.push(`${at}.source must be a .py script`);
        else if (opts.projectDir && !fs.existsSync(path.resolve(opts.projectDir, s.source))) errors.push(`${at}.source not found: ${s.source}`);
      }
      return s;
    });
  }

  if (m.qa !== undefined && !isObj(m.qa)) errors.push('qa must be an object');

  if (errors.length) throw new ManifestError(errors);
  return { ...m, warnings };
}

export function loadManifest(projectDir, opts = {}) {
  const manifestPath = path.join(projectDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new ManifestError([`manifest.json not found in ${projectDir}`]);
  }
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    throw new ManifestError([`manifest.json is not valid JSON: ${err.message}`]);
  }
  const expectedId = opts.expectedId ?? path.basename(projectDir);
  return validateManifest(raw, { projectDir, expectedId });
}

export function totalFrames(manifest) {
  return manifest.scenes.reduce((sum, s) => sum + s.durationFrames, 0);
}

export function sceneTimeline(manifest) {
  let frame = 0;
  return manifest.scenes.map((scene) => {
    const startFrame = frame;
    frame += scene.durationFrames;
    return {
      ...scene,
      timelineStartFrame: startFrame,
      timelineEndFrame: frame - 1,
      startSeconds: startFrame / manifest.format.fps,
      endSeconds: frame / manifest.format.fps,
    };
  });
}

/** Find the scene covering a global timeline timestamp. */
export function sceneAtTime(manifest, seconds) {
  return sceneTimeline(manifest).find((s) => seconds >= s.startSeconds && seconds < s.endSeconds) ?? null;
}
