// Generative Asset subsystem — pluggable providers.
// - LocalProceduralProvider works offline (Pillow/NumPy) and is fully tested.
// - OpenAICompatibleImageProvider is a real HTTP adapter for OpenAI-compatible /images/generations
//   endpoints (OpenAI, local gateways, etc.). It only runs when credentials are configured; in this
//   environment no external image API key is present, so live remote generation is documented as untested.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, TOOLS_DIR, ensureDir, loadConfig, resolveTool, runProcess, writeJsonAtomic } from '../core/tools.mjs';

export class AssetProvider {
  constructor(id) {
    this.id = id;
  }
  async health() {
    return { id: this.id, ok: false, reason: 'not implemented' };
  }
  async generate(_request) {
    throw new Error(`${this.id}: generate() not implemented`);
  }
}

export class LocalProceduralProvider extends AssetProvider {
  constructor() {
    super('local-procedural');
    this.capabilities = ['image', 'background', 'poster', 'texture'];
  }

  async health(config = loadConfig()) {
    const python = resolveTool('python', config);
    return {
      id: this.id,
      ok: Boolean(python.found),
      path: python.path,
      capabilities: this.capabilities,
      reason: python.found ? null : 'python not found (Pillow + NumPy required)',
    };
  }

  /**
   * Generate a deterministic PNG from prompt + seed. Caches by sidecar metadata.
   * @param {{prompt: string, outPath: string, width?: number, height?: number, seed?: number, style?: string}} req
   */
  async generate(req, config = loadConfig()) {
    const { prompt = '', width = 1280, height = 720, style = 'auto' } = req;
    if (!req.outPath) throw new Error('LocalProceduralProvider.generate: outPath is required');
    const outPath = path.resolve(req.outPath);
    const seed = Number.isInteger(req.seed) ? req.seed : parseInt(crypto.createHash('sha256').update(prompt).digest('hex').slice(0, 8), 16);
    const metaPath = `${outPath}.meta.json`;
    const expected = { provider: this.id, kind: 'image', prompt, width, height, seed, style };
    if (fs.existsSync(outPath) && fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        const same = ['provider', 'prompt', 'width', 'height', 'seed', 'style'].every((k) => meta[k] === expected[k]);
        if (same) return { ok: true, cached: true, path: outPath, meta };
      } catch {}
    }
    const python = resolveTool('python', config);
    if (!python.found) throw new Error('LocalProceduralProvider: python not found');
    ensureDir(path.dirname(outPath));
    const script = path.join(TOOLS_DIR, 'integrations', 'procedural_asset.py');
    const res = await runProcess(
      python.path,
      [script, '--out', outPath, '--prompt', prompt, '--width', String(width), '--height', String(height), '--seed', String(seed), '--style', String(style)],
      { timeoutMs: 120000 }
    );
    if (res.code !== 0) throw new Error(`LocalProceduralProvider failed (${res.code}): ${res.stderr.slice(-500)}`);
    const lines = res.stdout.trim().split(/\r?\n/).filter(Boolean);
    const info = JSON.parse(lines[lines.length - 1]);
    if (!info.ok || !fs.existsSync(outPath)) throw new Error(`LocalProceduralProvider produced no file: ${res.stdout.slice(-300)}`);
    const meta = {
      ...expected,
      path: path.relative(ROOT, outPath).replace(/\\/g, '/'),
      sha256: info.sha256,
      generatedAt: new Date().toISOString(),
      generator: 'integrations/procedural_asset.py (Pillow + NumPy)',
    };
    writeJsonAtomic(metaPath, meta);
    return { ok: true, cached: false, path: outPath, meta };
  }
}

export class OpenAICompatibleImageProvider extends AssetProvider {
  constructor() {
    super('openai-compatible');
    this.capabilities = ['image'];
  }

  configFromEnv() {
    const apiKey = process.env.OPENAI_API_KEY || process.env.IMAGE_API_KEY;
    const baseUrl = (process.env.OPENAI_BASE_URL || process.env.IMAGE_API_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = process.env.OPENAI_IMAGE_MODEL || process.env.IMAGE_MODEL || 'gpt-image-1';
    return { apiKey, baseUrl, model, configured: Boolean(apiKey) };
  }

  async health() {
    const cfg = this.configFromEnv();
    return {
      id: this.id,
      ok: cfg.configured,
      baseUrl: cfg.baseUrl,
      model: cfg.model,
      status: cfg.configured ? 'configured' : 'not-configured (set OPENAI_API_KEY + optional OPENAI_BASE_URL / OPENAI_IMAGE_MODEL)',
      tested: false,
      reason: cfg.configured ? 'live remote calls are not exercised by offline tests' : 'no API key in environment',
    };
  }

  /** @param {{prompt: string, outPath: string, size?: string, seed?: number, model?: string}} req */
  async generate(req) {
    const cfg = this.configFromEnv();
    if (!cfg.configured) throw new Error('OpenAICompatibleImageProvider: not configured (set OPENAI_API_KEY or IMAGE_API_KEY)');
    if (!req.outPath) throw new Error('OpenAICompatibleImageProvider.generate: outPath is required');
    if (!req.prompt) throw new Error('OpenAICompatibleImageProvider.generate: prompt is required');
    const outPath = path.resolve(req.outPath);
    const metaPath = `${outPath}.meta.json`;
    const model = req.model || cfg.model;
    const size = req.size || '1024x1024';
    // Cache identical request (prompt/model/size/seed).
    if (fs.existsSync(outPath) && fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (meta.provider === this.id && meta.prompt === req.prompt && meta.model === model && meta.size === size && meta.seed === (req.seed ?? null)) {
          return { ok: true, cached: true, path: outPath, meta };
        }
      } catch {}
    }
    const body = { model, prompt: req.prompt, size, n: 1 };
    if (req.seed !== undefined) body.seed = req.seed;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Number(process.env.ASSET_HTTP_TIMEOUT_MS) || 120000);
    let json;
    try {
      const res = await fetch(`${cfg.baseUrl}/images/generations`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`image API ${res.status}: ${text.slice(0, 300)}`);
      json = JSON.parse(text);
    } finally {
      clearTimeout(timer);
    }
    const item = json.data?.[0];
    if (!item) throw new Error('image API returned no data');
    ensureDir(path.dirname(outPath));
    if (item.b64_json) {
      fs.writeFileSync(outPath, Buffer.from(item.b64_json, 'base64'));
    } else if (item.url) {
      const controller2 = new AbortController();
      const timer2 = setTimeout(() => controller2.abort(), Number(process.env.ASSET_HTTP_TIMEOUT_MS) || 120000);
      try {
        const res = await fetch(item.url, { signal: controller2.signal });
        if (!res.ok) throw new Error(`asset download failed: ${res.status}`);
        fs.writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
      } finally {
        clearTimeout(timer2);
      }
    } else {
      throw new Error('image API item has neither b64_json nor url');
    }
    const meta = {
      provider: this.id,
      kind: 'image',
      prompt: req.prompt,
      model,
      size,
      seed: req.seed ?? null,
      path: path.relative(ROOT, outPath).replace(/\\/g, '/'),
      generatedAt: new Date().toISOString(),
      revisedPrompt: item.revised_prompt ?? null,
      usage: json.usage ?? null,
    };
    writeJsonAtomic(metaPath, meta);
    return { ok: true, cached: false, path: outPath, meta };
  }
}

export const assetProviders = {
  'local-procedural': new LocalProceduralProvider(),
  'openai-compatible': new OpenAICompatibleImageProvider(),
};

export function getAssetProvider(id) {
  const p = assetProviders[id];
  if (!p) throw new Error(`Unknown asset provider "${id}". Available: ${Object.keys(assetProviders).join(', ')}`);
  return p;
}

export async function generateAsset({ provider = 'local-procedural', ...request }, config = loadConfig()) {
  return getAssetProvider(provider).generate(request, config);
}
