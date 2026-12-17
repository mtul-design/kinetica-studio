#!/usr/bin/env python
"""Frame statistics for Kinetica Studio QA (Pillow + NumPy)."""
import json
import sys

try:
    import numpy as np
    from PIL import Image
except Exception as exc:  # pragma: no cover
    print(json.dumps({"ok": False, "error": f"dependencies missing: {exc}"}))
    sys.exit(2)


def analyze(path):
    img = Image.open(path).convert("RGB")
    arr = np.asarray(img, dtype=np.float32)
    luma = 0.2126 * arr[:, :, 0] + 0.7152 * arr[:, :, 1] + 0.0722 * arr[:, :, 2]
    mean = float(luma.mean())
    std = float(luma.std())
    lo = float(luma.min())
    hi = float(luma.max())
    # Unique quantized colors (rough) catches flat frames and simple single-color screens.
    q = (arr // 8).astype(np.int32)
    codes = q[:, :, 0] * 1024 + q[:, :, 1] * 32 + q[:, :, 2]
    unique = int(np.unique(codes).size)
    return {
        "file": path,
        "width": img.width,
        "height": img.height,
        "lumaMean": round(mean, 3),
        "lumaStd": round(std, 3),
        "lumaMin": round(lo, 2),
        "lumaMax": round(hi, 2),
        "lumaRange": round(hi - lo, 2),
        "uniqueColors": unique,
    }


def main():
    args = sys.argv[1:]
    min_std = 2.0
    files = []
    i = 0
    while i < len(args):
        if args[i] == "--min-std":
            min_std = float(args[i + 1])
            i += 2
            continue
        files.append(args[i])
        i += 1
    frames = []
    for f in files:
        try:
            stats = analyze(f)
            stats["blank"] = bool(stats["lumaStd"] < min_std or stats["lumaRange"] < 8.0)
            frames.append(stats)
        except Exception as exc:
            frames.append({"file": f, "error": str(exc), "blank": True})
    print(json.dumps({"ok": True, "minStd": min_std, "frames": frames}))


if __name__ == "__main__":
    main()
