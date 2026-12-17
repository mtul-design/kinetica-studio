#!/usr/bin/env python
"""Local procedural asset generator (Pillow + NumPy). Deterministic from prompt + seed; no network."""
import argparse
import colorsys
import hashlib
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def hsl_rgb(h, s, l):
    r, g, b = colorsys.hls_to_rgb(h % 1.0, max(0.0, min(1.0, l)), max(0.0, min(1.0, s)))
    return int(r * 255), int(g * 255), int(b * 255)


def make_palette(seed, style):
    rng = random.Random(seed ^ 0x5F3759DF)
    base_h = rng.random()
    if style == "light":
        bg = (hsl_rgb(base_h + 0.52, 0.18, 0.95), hsl_rgb(base_h + 0.58, 0.25, 0.87), hsl_rgb(base_h + 0.46, 0.16, 0.98), hsl_rgb(base_h + 0.6, 0.2, 0.92))
        accents = [hsl_rgb(base_h, 0.82, 0.5), hsl_rgb(base_h + 0.08, 0.78, 0.56), hsl_rgb(base_h + 0.42, 0.7, 0.46), hsl_rgb(base_h + 0.52, 0.2, 0.22)]
    else:
        bg = (hsl_rgb(base_h + 0.58, 0.45, 0.08), hsl_rgb(base_h + 0.64, 0.5, 0.14), hsl_rgb(base_h + 0.52, 0.42, 0.06), hsl_rgb(base_h + 0.7, 0.48, 0.11))
        accents = [hsl_rgb(base_h, 0.85, 0.58), hsl_rgb(base_h + 0.09, 0.8, 0.62), hsl_rgb(base_h + 0.48, 0.75, 0.56), hsl_rgb(base_h + 0.55, 0.55, 0.72)]
    return bg, accents


def bilinear_gradient(w, h, corners):
    tl, tr, bl, br = [np.array(c, dtype=np.float32) for c in corners]
    xs = np.linspace(0, 1, w, dtype=np.float32)[None, :, None]
    ys = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    top = tl * (1 - xs) + tr * xs
    bottom = bl * (1 - xs) + br * xs
    arr = top * (1 - ys) + bottom * ys
    return arr


def generate(prompt, seed, width, height, style):
    rng = random.Random(seed)
    bg, accents = make_palette(seed, style)
    base = bilinear_gradient(width, height, bg)
    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), "RGB").convert("RGBA")

    # Soft light blobs
    glow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i in range(3):
        c = accents[i % len(accents)]
        cx = rng.uniform(0.15, 0.85) * width
        cy = rng.uniform(0.15, 0.85) * height
        r = rng.uniform(0.22, 0.42) * max(width, height)
        gd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*c, rng.randint(52, 96)))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=max(width, height) * 0.07))
    img = Image.alpha_composite(img, glow)

    # Geometric composition: rings, bars, orbiting dots, soft lines (deterministic layout)
    shapes = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shapes)
    unit = min(width, height)
    cx = rng.uniform(0.36, 0.64) * width
    cy = rng.uniform(0.36, 0.64) * height
    for k in range(4):
        c = accents[k % len(accents)]
        r = unit * (0.14 + k * 0.105 + rng.uniform(-0.02, 0.02))
        width_px = max(2, int(unit * (0.018 - k * 0.0025)))
        start = rng.uniform(0, 360)
        end = start + rng.uniform(150, 310)
        sd.arc((cx - r, cy - r, cx + r, cy + r), start=start, end=end, fill=(*c, 225), width=width_px)
        ang = math.radians(start)
        dot = r * 0.045
        dx, dy = cx + math.cos(ang) * r, cy + math.sin(ang) * r
        sd.ellipse((dx - dot, dy - dot, dx + dot, dy + dot), fill=(*c, 255))

    for i in range(5):
        c = accents[(i + 1) % len(accents)]
        w = unit * rng.uniform(0.08, 0.24)
        h = max(4, int(unit * rng.uniform(0.014, 0.03)))
        x = rng.uniform(0.08, 0.72) * width
        y = rng.uniform(0.12, 0.86) * height
        sd.rounded_rectangle((x, y, x + w, y + h), radius=h / 2, fill=(*c, rng.randint(130, 215)))

    for _ in range(26):
        c = accents[rng.randrange(len(accents))]
        r = unit * rng.uniform(0.004, 0.014)
        x = rng.uniform(0.04, 0.96) * width
        y = rng.uniform(0.04, 0.96) * height
        sd.ellipse((x - r, y - r, x + r, y + r), fill=(*c, rng.randint(90, 220)))

    # Soft outer glow under crisp shapes + light blur on a copy for depth
    blur_copy = shapes.filter(ImageFilter.GaussianBlur(radius=unit * 0.012))
    img = Image.alpha_composite(img, blur_copy)
    img = Image.alpha_composite(img, shapes)

    # Subtle vignette + grain
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
    nx = (xx / max(1, width - 1) - 0.5) * 2
    ny = (yy / max(1, height - 1) - 0.5) * 2
    vignette = 1.0 - 0.16 * np.clip((nx * nx + ny * ny) - 0.35, 0, 1)
    noise = np.random.default_rng(seed & 0xFFFFFFFF).normal(0, 1.8, arr.shape[:2])[:, :, None]
    arr = np.clip(arr * vignette[:, :, None] + noise, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--prompt", default="")
    parser.add_argument("--out", required=True)
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--seed", type=int, default=None)
    parser.add_argument("--style", choices=["auto", "dark", "light"], default="auto")
    args = parser.parse_args()
    prompt = args.prompt or "abstract motion background"
    seed = args.seed if args.seed is not None else int(hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:8], 16)
    style = args.style
    if style == "auto":
        style = "light" if any(w in prompt.lower() for w in ("light", "светл", "бел", "apple", "clean")) else "dark"
    out = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img = generate(prompt, seed, max(64, args.width), max(64, args.height), style)
    img.save(out, "PNG", optimize=True)
    digest = hashlib.sha256(open(out, "rb").read()).hexdigest()
    print(json.dumps({"ok": True, "path": out, "width": img.width, "height": img.height, "seed": seed, "style": style, "sha256": digest}))


if __name__ == "__main__":
    main()
