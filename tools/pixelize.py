#!/usr/bin/env python3
"""Post-process generated images into game pixel-art assets.

Pipeline: optional chroma-key (solid background removal) -> trim to content
-> fit to target size -> posterize -> bottom-center anchor on transparent canvas.

Usage:
  pixelize.py INPUT.png OUTPUT.png TARGET_W TARGET_H [--keep-aspect]
  pixelize.py INPUT.png OUTPUT.png TARGET_W TARGET_H --background

Requires Pillow.
"""
import sys
from PIL import Image, ImageOps


def chroma_key(img: Image.Image) -> Image.Image:
    """Make a near-uniform solid background transparent."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    corners = [rgba.getpixel(p) for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]]
    # Corner colors must roughly agree to be treated as a background.
    if max(max(c) - min(c) for c in corners) > 24 or any(c[3] < 250 for c in corners):
        return rgba  # already mixed/transparent content; leave alone

    def dist(a, b):
        return max(abs(a[i] - b[i]) for i in range(3))

    bg = corners[0]
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            if dist(px[x, y], bg) <= 28:
                px[x, y] = (0, 0, 0, 0)
    # Second pass: eat halos on pixels touching transparency.
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and dist((r, g, b), bg) <= 64 and _touch_transparent(px, x, y, w, h):
                px[x, y] = (r, g, b, max(0, a - 96))
    return rgba


def _touch_transparent(px, x, y, w, h):
    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
            return True
    return False


def posterize_rgba(img: Image.Image, bits: int = 5) -> Image.Image:
    r, g, b, a = img.split()
    return Image.merge("RGBA", (ImageOps.posterize(r, bits), ImageOps.posterize(g, bits),
                                ImageOps.posterize(b, bits), a))


def fit_asset(src: str, dst: str, tw: int, th: int) -> None:
    img = chroma_key(Image.open(src))
    bbox = img.getbbox()
    if bbox is None:
        raise SystemExit(f"{src}: fully transparent after chroma-key")
    img = img.crop(bbox)
    img.thumbnail((tw, th), Image.LANCZOS)
    img = posterize_rgba(img)
    canvas = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    canvas.paste(img, ((tw - img.width) // 2, th - img.height), img)
    canvas.save(dst)


def fit_background(src: str, dst: str, tw: int, th: int) -> None:
    img = Image.open(src).convert("RGB")
    img = ImageOps.fit(img, (tw, th), Image.LANCZOS)
    posterize_rgba(img.convert("RGBA")).convert("RGB").save(dst)


def main(argv):
    if len(argv) < 5:
        raise SystemExit(__doc__)
    src, dst, tw, th = argv[1], argv[2], int(argv[3]), int(argv[4])
    if "--background" in argv:
        fit_background(src, dst, tw, th)
    else:
        fit_asset(src, dst, tw, th)
    print(f"ok {dst} {tw}x{th}")


if __name__ == "__main__":
    main(sys.argv)
