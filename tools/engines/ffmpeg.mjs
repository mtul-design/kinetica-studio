// FFmpeg is the shared media pipeline: probing, encoding, concatenation, audio muxing and QA frames.
import fs from 'node:fs';
import path from 'node:path';
import { ensureDir, resolveTool, runProcess } from '../core/tools.mjs';

export function toolPaths(config) {
  return {
    ffmpeg: resolveTool('ffmpeg', config),
    ffprobe: resolveTool('ffprobe', config),
  };
}

export async function ffmpegHealth(config) {
  const { ffmpeg, ffprobe } = toolPaths(config);
  const out = { ffmpeg: { ...ffmpeg, version: null }, ffprobe: { ...ffprobe, version: null } };
  if (ffmpeg.found) {
    const res = await runProcess(ffmpeg.path, ['-version'], { timeoutMs: 15000 });
    out.ffmpeg.version = (res.stdout.split(/\r?\n/)[0] || '').trim() || null;
    out.ffmpeg.ok = res.code === 0;
  } else out.ffmpeg.ok = false;
  if (ffprobe.found) {
    const res = await runProcess(ffprobe.path, ['-version'], { timeoutMs: 15000 });
    out.ffprobe.version = (res.stdout.split(/\r?\n/)[0] || '').trim() || null;
    out.ffprobe.ok = res.code === 0;
  } else out.ffprobe.ok = false;
  out.ok = Boolean(out.ffmpeg.ok && out.ffprobe.ok);
  return out;
}

function parseFraction(str) {
  if (!str || typeof str !== 'string') return null;
  const [a, b] = str.split('/').map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
  return a / b;
}

export async function probe(file, config) {
  if (!fs.existsSync(file)) {
    return { ok: false, error: `file not found: ${file}` };
  }
  const { ffprobe } = toolPaths(config);
  if (!ffprobe.found) return { ok: false, error: 'ffprobe not found' };
  const res = await runProcess(
    ffprobe.path,
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file],
    { timeoutMs: 60000 }
  );
  if (res.code !== 0) return { ok: false, error: `ffprobe failed (${res.code}): ${res.stderr.slice(-300)}` };
  let data;
  try {
    data = JSON.parse(res.stdout);
  } catch {
    return { ok: false, error: 'ffprobe returned invalid JSON' };
  }
  const streams = data.streams || [];
  const v = streams.find((s) => s.codec_type === 'video');
  const a = streams.find((s) => s.codec_type === 'audio');
  if (!v) return { ok: false, error: 'no video stream' };
  const duration = Number(data.format?.duration ?? v.duration ?? 0);
  const avgFps = parseFraction(v.avg_frame_rate);
  const rFps = parseFraction(v.r_frame_rate);
  const fps = rFps ?? avgFps ?? null;
  const nbFrames = Number(v.nb_frames) || (Number.isFinite(duration) && fps ? Math.round(duration * fps) : null);
  const effectiveFps = nbFrames && duration > 0 ? nbFrames / duration : fps;
  return {
    ok: true,
    file,
    duration,
    width: Number(v.width),
    height: Number(v.height),
    fps,
    avgFps: avgFps ?? fps,
    effectiveFps,
    codec: v.codec_name,
    profile: v.profile ?? null,
    pixFmt: v.pix_fmt ?? null,
    nbFrames,
    hasAudio: Boolean(a),
    audioCodec: a?.codec_name ?? null,
    audioChannels: a?.channels ?? null,
    audioSampleRate: a?.sample_rate ? Number(a.sample_rate) : null,
    sizeBytes: fs.existsSync(file) ? fs.statSync(file).size : 0,
    format: data.format?.format_name ?? null,
    raw: data,
  };
}

export async function runFfmpeg(args, config, opts = {}) {
  const { ffmpeg } = toolPaths(config);
  if (!ffmpeg.found) throw new Error('ffmpeg not found');
  const res = await runProcess(ffmpeg.path, ['-hide_banner', '-nostdin', ...args], {
    timeoutMs: opts.timeoutMs ?? 3_600_000,
    onLine: opts.onLine ?? null,
  });
  if (res.code !== 0) {
    throw new Error(`ffmpeg failed (${res.code}): ${res.stderr.slice(-1200)}`);
  }
  return res;
}

function escapeConcatPath(p) {
  return path.resolve(p).replace(/\\/g, '/').replace(/'/g, "'\\''");
}

/**
 * Concatenate scene clips. Tries stream-copy first (fast, lossless, works for long videos);
 * falls back to a normalized re-encode when codecs/parameters differ or copy fails validation.
 */
export async function concatClips(files, outPath, opts = {}) {
  const {
    config,
    crf = 18,
    preset = 'medium',
    width,
    height,
    fps,
    allowReencodeFallback = true,
  } = opts;
  ensureDir(path.dirname(outPath));
  const listPath = `${outPath}.concat.txt`;
  const tmpCopy = `${outPath}.copy.mp4`;
  const writeList = () =>
    fs.writeFileSync(
      listPath,
      files.map((f) => `file '${escapeConcatPath(f)}'`).join('\n') + '\n',
      'utf8'
    );

  let copyError = null;
  try {
    if (files.length === 1) {
      fs.copyFileSync(files[0], tmpCopy);
    } else {
      writeList();
      await runFfmpeg(
        ['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-an', '-c', 'copy', '-movflags', '+faststart', tmpCopy],
        config
      );
    }
    const probeRes = await probe(tmpCopy, config);
    const expected = files.reduce((sum, f) => sum + (fs.existsSync(f) ? (opts.durations?.[f] ?? 0) : 0), 0);
    const durationOk = !expected || (probeRes.ok && Math.abs(probeRes.duration - expected) <= 0.35);
    if (probeRes.ok && durationOk) {
      fs.renameSync(tmpCopy, outPath);
      try {
        fs.unlinkSync(listPath);
      } catch {}
      return { output: outPath, mode: 'copy', probe: probeRes };
    }
    copyError = new Error(`stream copy validation failed (expected ${expected.toFixed(3)}s, got ${probeRes.duration ?? '?'}s)`);
  } catch (err) {
    copyError = err;
  }

  try {
    fs.rmSync(tmpCopy, { force: true });
  } catch {}
  if (!allowReencodeFallback) throw copyError;

  // Normalized re-encode fallback: scale/fps/format every input so mixed-engine clips concatenate cleanly.
  const tmpOut = `${outPath}.reencode.mp4`;
  const inputs = files.flatMap((f) => ['-i', f]);
  const norm = files
    .map((_, i) => {
      const chain = [];
      if (fps) chain.push(`fps=${fps}`);
      if (width && height) chain.push(`scale=${width}:${height}:flags=lanczos`);
      chain.push('setsar=1', 'format=yuv420p');
      return `[${i}:v]${chain.join(',')}[v${i}]`;
    })
    .join(';');
  const concatIn = files.map((_, i) => `[v${i}]`).join('');
  const filter = `${norm};${concatIn}concat=n=${files.length}:v=1:a=0[v]`;
  try {
    await runFfmpeg(
      [
        '-y',
        ...inputs,
        '-filter_complex',
        filter,
        '-map',
        '[v]',
        '-an',
        '-c:v',
        'libx264',
        '-preset',
        preset,
        '-crf',
        String(crf),
        '-pix_fmt',
        'yuv420p',
        ...(fps ? ['-r', String(fps)] : []),
        '-movflags',
        '+faststart',
        tmpOut,
      ],
      config
    );
    fs.renameSync(tmpOut, outPath);
    try {
      fs.unlinkSync(listPath);
    } catch {}
    return { output: outPath, mode: 'reencode', fallbackReason: String(copyError?.message || copyError) };
  } catch (err) {
    fs.rmSync(tmpOut, { force: true });
    throw new Error(`concat failed (copy: ${copyError?.message}; reencode: ${err.message})`);
  }
}

export async function encodeImageSequence(opts) {
  const {
    inputPattern,
    startNumber = 1,
    frames = null,
    fps,
    outPath,
    crf = 16,
    preset = 'medium',
    config,
    onLine,
  } = opts;
  ensureDir(path.dirname(outPath));
  const tmp = `${outPath}.encoding.mp4`;
  await runFfmpeg(
    [
      '-y',
      '-framerate',
      String(fps),
      '-start_number',
      String(startNumber),
      '-i',
      inputPattern,
      ...(frames ? ['-frames:v', String(frames)] : []),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      preset,
      '-crf',
      String(crf),
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(fps),
      '-movflags',
      '+faststart',
      tmp,
    ],
    config,
    { onLine }
  );
  fs.renameSync(tmp, outPath);
  return outPath;
}

/**
 * Mux an audio bed into the assembled video. Audio is looped if requested, padded/trimmed
 * to video duration, and optionally faded out; video is stream-copied.
 */
export async function muxAudio(opts) {
  const {
    videoPath,
    audioPath,
    outPath,
    durationSeconds,
    volume = 1,
    loop = false,
    fadeOutSeconds = 0,
    config,
  } = opts;
  ensureDir(path.dirname(outPath));
  const tmp = `${outPath}.mux.mp4`;
  const dur = Math.max(0.01, Number(durationSeconds));
  const filters = [`volume=${Number(volume)}`];
  if (fadeOutSeconds > 0) {
    const fade = Math.min(fadeOutSeconds, dur);
    filters.push(`afade=t=out:st=${Math.max(0, dur - fade).toFixed(3)}:d=${fade.toFixed(3)}`);
  }
  const args = ['-y', '-i', videoPath];
  if (loop) args.push('-stream_loop', '-1');
  args.push(
    '-i',
    audioPath,
    '-filter_complex',
    `[1:a]${filters.join(',')}[a]`,
    '-map',
    '0:v:0',
    '-map',
    '[a]',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-t',
    dur.toFixed(3),
    '-movflags',
    '+faststart',
    tmp
  );
  await runFfmpeg(args, config);
  fs.renameSync(tmp, outPath);
  return outPath;
}

export async function extractFrame(videoPath, timeSeconds, outPng, config) {
  ensureDir(path.dirname(outPng));
  await runFfmpeg(
    ['-y', '-ss', Math.max(0, timeSeconds).toFixed(3), '-i', videoPath, '-frames:v', '1', '-update', '1', outPng],
    config,
    { timeoutMs: 120000 }
  );
  return outPng;
}

export async function makeContactSheet(tileFiles, labels, outPath, opts = {}) {
  const { config, cols = 4, tileWidth = 360 } = opts;
  ensureDir(path.dirname(outPath));
  const count = tileFiles.length;
  if (!count) throw new Error('makeContactSheet: no files');
  const rows = Math.ceil(count / cols);
  const font = 'C:\\Windows\\Fonts\\consola.ttf';
  const fontOpt = fs.existsSync(font) ? `fontfile='C\\:/Windows/Fonts/consola.ttf':` : '';
  const build = (withLabels) => {
    const args = ['-y'];
    for (const f of tileFiles) args.push('-i', f);
    const parts = [];
    const streams = [];
    for (let i = 0; i < count; i += 1) {
      const draw =
        withLabels && labels?.[i]
          ? `,drawbox=x=6:y=6:w=${Math.max(84, String(labels[i]).length * 10 + 14)}:h=26:color=black@0.8:t=fill,drawtext=${fontOpt}text='${String(labels[i]).replace(/'/g, '')}':x=13:y=11:fontsize=16:fontcolor=white`
          : '';
      parts.push(`[${i}:v]scale=${tileWidth}:-2${draw},setsar=1[v${i}]`);
      streams.push(`[v${i}]`);
    }
    parts.push(`${streams.join('')}concat=n=${count}:v=1:a=0,tile=${cols}x${rows}:padding=8:margin=8:color=0x111116[out]`);
    args.push('-filter_complex', parts.join(';'), '-map', '[out]', '-frames:v', '1', '-update', '1', outPath);
    return args;
  };
  try {
    await runFfmpeg(build(true), config);
  } catch {
    await runFfmpeg(build(false), config);
  }
  return outPath;
}
