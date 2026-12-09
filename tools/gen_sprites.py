#!/usr/bin/env python3
"""Hand-authored pixel-art generator for Goblin Siege (see especs/spritesPixelArt.md).

Draws every entity on a low-resolution grid (units 32x32, structures at half
their logical size), adds a dark outline, upscales 2x with nearest-neighbour
and writes RAW PNGs. Feed the raw files to tools/pixelize.py to produce the
final assets (trim -> posterize -> bottom-center anchor).

Usage:
  gen_sprites.py RAW_DIR            # writes RAW_DIR/<name>.png + background.png
  gen_sprites.py RAW_DIR --sheet    # also writes RAW_DIR/_sheet.png (preview)

Requires Pillow.
"""
import math
import os
import random
import sys

from PIL import Image

CLEAR = (0, 0, 0, 0)
OUTLINE = "#1b1724"


def rgba(value):
    value = value.lstrip("#")
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), 255)


class Canvas:
    """Tiny pixel canvas with the few primitives pixel art needs."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.img = Image.new("RGBA", (w, h), CLEAR)
        self.px = self.img.load()

    def set(self, x, y, color):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = rgba(color) if isinstance(color, str) else color

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[x, y]
        return CLEAR

    def rect(self, x0, y0, x1, y1, color):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.set(x, y, color)

    def hline(self, x0, x1, y, color):
        self.rect(x0, y, x1, y, color)

    def vline(self, x, y0, y1, color):
        self.rect(x, y0, x, y1, color)

    def line(self, x0, y0, x1, y1, color):
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.set(x0, y0, color)
            if x0 == x1 and y0 == y1:
                return
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def disc(self, cx, cy, r, color):
        for y in range(int(cy - r - 1), int(cy + r + 2)):
            for x in range(int(cx - r - 1), int(cx + r + 2)):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.5:
                    self.set(x, y, color)

    def spans(self, data, palette):
        """data: {row: [(start_col, 'chars'), ...]}; palette: char -> hex."""
        for row, segments in data.items():
            for start, chars in segments:
                for i, ch in enumerate(chars):
                    self.set(start + i, row, palette[ch])

    def outline(self, color=OUTLINE):
        """Paints every transparent pixel that touches an opaque one."""
        edge = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[x, y][3]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if self.get(x + dx, y + dy)[3]:
                        edge.append((x, y))
                        break
        for x, y in edge:
            self.set(x, y, color)

    def finish(self, scale=2, outline=True):
        if outline:
            self.outline()
        box = self.img.getbbox()
        if box[2] - box[0] > self.w or box[3] - box[1] > self.h:
            raise SystemExit("sprite overflows its grid")
        return self.img.resize((self.w * scale, self.h * scale), Image.NEAREST)


def rows(first, last, segments):
    return {row: segments for row in range(first, last + 1)}


def merge(*parts):
    out = {}
    for part in parts:
        for row, segments in part.items():
            out.setdefault(row, []).extend(segments)
    return out


# --------------------------------------------------------------------------
# Horse (shared by the three cavalry units). Facing right.
#   H coat, h coat shade, m mane/tail, f hoof, e eye, n nostril
# --------------------------------------------------------------------------

HORSE_BODY = {
    7: [(22, "H")],
    8: [(22, "HH")],
    9: [(21, "mHHH")],
    10: [(20, "mHHHHH")],
    11: [(19, "mmHHeHHH")],
    12: [(18, "mmHHHHHHHH")],
    13: [(17, "mmHHHHHHHHHH")],
    14: [(16, "mmHHHHH"), (24, "hHHHn")],
    15: [(15, "mmHHHHHH"), (25, "hhh")],
    16: [(4, "mm" + "H" * 18)],
    17: [(2, "mmm" + "H" * 19)],
    18: [(1, "mmm"), (5, "H" * 18)],
    19: [(1, "mm"), (5, "H" * 18)],
    20: [(1, "mm"), (5, "HH" + "h" * 13 + "HHH")],
    21: [(1, "m"), (6, "h" * 15)],
}

LEGS_GALLOP = {
    22: [(4, "HHH"), (8, "hh"), (15, "hh"), (18, "HHH")],
    23: [(3, "HHH"), (7, "hh"), (15, "hh"), (20, "HHH")],
    24: [(2, "HHH"), (7, "hh"), (16, "hh"), (22, "HHH")],
    25: [(2, "HH"), (6, "hh"), (16, "hh"), (24, "HH")],
    26: [(1, "HH"), (6, "hh"), (17, "hh"), (25, "HH")],
    27: [(1, "ff"), (5, "hh"), (17, "hh"), (26, "ff")],
    28: [(5, "hh"), (18, "hh")],
    29: [(5, "ff"), (18, "ff")],
}

LEGS_WALK = {
    22: [(5, "HHH"), (9, "hh"), (15, "hh"), (19, "HH")],
    23: [(5, "HHH"), (9, "hh"), (15, "hh"), (19, "HHH")],
    24: [(6, "HH"), (10, "hh"), (15, "hh"), (20, "HHH")],
    25: [(6, "HH"), (10, "hh"), (15, "hh"), (22, "HH")],
    26: [(5, "HH"), (10, "hh"), (15, "hh"), (22, "HH")],
    27: [(5, "HH"), (10, "hh"), (15, "hh"), (21, "ff")],
    28: [(5, "HH"), (10, "hh"), (15, "hh")],
    29: [(5, "fff"), (10, "fff"), (15, "fff")],
}

RIDER_LEG = {
    15: [(10, "LLLLL")],
    16: [(11, "LLLL")],
    17: [(12, "LLL")],
    18: [(12, "LLL")],
    19: [(12, "BBB")],
    20: [(12, "BBB")],
    21: [(12, "BBBB")],
}


def light_cavalry():
    c = Canvas(32, 32)
    horse = {"H": "#b0854e", "h": "#8a6238", "m": "#4a3220", "f": "#2a1f18",
             "e": OUTLINE, "n": "#5c3f26"}
    c.spans(merge(HORSE_BODY, LEGS_GALLOP), horse)
    tack = {"S": "#5c4326", "x": "#2a4070", "X": "#d8dde6"}
    c.spans({15: [(7, "SS"), (15, "S")], 16: [(8, "x" * 8)], 17: [(8, "x" * 8)],
             18: [(8, "X" * 8)]}, tack)
    rider = {"k": "#b9c4d4", "K": "#7f8ea6", "s": "#e0b184", "e": OUTLINE,
             "T": "#3f5f9e", "t": "#2a4070", "w": "#d8dde6", "a": "#7a5a36",
             "g": "#5c4326", "L": "#5c4326", "B": "#2e2219", "b": "#3a2a18",
             "o": "#d9a92c"}
    c.spans(merge({
        2: [(10, "kkkk")],
        3: [(9, "kkkkkk")],
        4: [(9, "kKssss")],
        5: [(10, "Ksses")],
        6: [(11, "sss")],
        7: [(8, "aTTTTTTa"), (18, "g")],
        8: [(8, "awTTTTwaaa")],
        9: [(8, "awTTTTw")],
        10: [(8, "awTTTTw")],
        11: [(8, "gwTTTTw")],
        12: [(9, "wTTTTw")],
        13: [(9, "bbbobb")],
        14: [(9, "tTTTTt")],
        # sword
        6: [(18, "o")],
        1: [(23, "w")],
    }, RIDER_LEG), rider)
    c.spans({6: [(11, "sss"), (18, "o")], 5: [(19, "ww")], 4: [(20, "ww")],
             3: [(21, "ww")], 2: [(22, "ww")]}, rider)
    return c.finish()


def mounted_archer():
    c = Canvas(32, 32)
    horse = {"H": "#8a623c", "h": "#684628", "m": "#2e2018", "f": "#1f1712",
             "e": OUTLINE, "n": "#4a301c"}
    c.spans(merge(HORSE_BODY, LEGS_GALLOP), horse)
    tack = {"S": "#3a2a18", "x": "#3e6b28", "X": "#3f5f9e", "q": "#7a5a36",
            "Q": "#5c4326", "w": "#e6e0cc"}
    c.spans({15: [(7, "SS"), (15, "S")], 16: [(8, "x" * 8)], 17: [(8, "x" * 8)],
             18: [(8, "X" * 8)],
             11: [(4, "w"), (6, "w")], 12: [(4, "qqQ")], 13: [(4, "qqQ")],
             14: [(5, "qqQ")]}, tack)
    c.spans({15: [(5, "qQ")]}, tack)
    rider = {"c": "#3e6b28", "C": "#2c4f1c", "s": "#e0b184", "e": OUTLINE,
             "G": "#5a8f3c", "l": "#7a5a36", "g": "#5c4326", "u": "#3f5f9e",
             "o": "#d9a92c", "L": "#5c4326", "B": "#2e2219", "D": "#3e6b28"}
    c.spans(merge({
        2: [(10, "cccc")],
        3: [(9, "cccccc")],
        4: [(9, "cCssss")],
        5: [(9, "cCsses")],
        6: [(9, "cC"), (11, "sss")],
        7: [(8, "GGGGGGGGGGG"), (19, "g")],
        8: [(6, "gDD"), (9, "lGGGGG")],
        9: [(9, "GlGGGG")],
        10: [(9, "GGlGGG")],
        11: [(9, "GGGlGG")],
        12: [(9, "GGGGlG")],
        13: [(9, "uuuouu")],
        14: [(9, "DGGGGD")],
    }, RIDER_LEG), rider)
    bow = {"B": "#c9a06a", "w": "#e6e0cc", "A": "#d9cba6", "h": "#d8dde6",
           "g": "#5c4326"}
    c.spans({1: [(17, "B")], 2: [(18, "B")], 3: [(19, "B")], 4: [(20, "B")],
             5: [(20, "B")], 6: [(15, "g"), (16, "AAAAAAA"), (23, "hh")],
             7: [(20, "B")], 8: [(20, "B")], 9: [(19, "B")], 10: [(18, "B")],
             11: [(17, "B")]}, bow)
    c.outline()
    # The string is laid over the outline so the bow reads as open.
    c.spans({2: [(17, "w")], 3: [(16, "w")], 4: [(16, "w")], 5: [(15, "w")],
             8: [(16, "w")], 9: [(17, "w")], 10: [(17, "w")]}, bow)
    return c.finish(outline=False)


def heavy_cavalry():
    c = Canvas(32, 32)
    cape = {"c": "#3f5f9e", "C": "#2a4070"}
    c.spans({7: [(7, "c")], 8: [(6, "ccc")], 9: [(5, "cccc")], 10: [(4, "ccccc")],
             11: [(4, "cCccc")], 12: [(3, "cCCccc")], 13: [(3, "ccCCcc")],
             14: [(2, "cccCCcc")], 15: [(2, "cc"), (5, "cc")]}, cape)
    horse = {"H": "#746d80", "h": "#565062", "m": "#2c2836", "f": "#1f1b27",
             "e": OUTLINE, "n": "#2c2836"}
    c.spans(merge(HORSE_BODY, LEGS_WALK), horse)
    bard = {"Z": "#9fb0c8", "z": "#6f7f9a", "U": "#3f5f9e", "u": "#2a4070",
            "o": "#d9a92c", "S": "#3a2a18"}
    c.spans({
        9: [(22, "ZZZ")],
        10: [(22, "ZZZZ")],
        11: [(24, "ZZZ")],
        12: [(23, "ZZZZZ")],
        13: [(24, "ZZZZz")],
        14: [(18, "zZZZZ")],
        15: [(17, "zZZZZZ"), (7, "SS")],
        16: [(6, "U" * 14), (20, "zZZZ")],
        17: [(5, "U" * 15), (20, "zZZZ")],
        18: [(5, "U" * 15), (20, "zZZ")],
        19: [(5, "UUUoUUUUUUUUUUU"), (20, "zZZ")],
        20: [(5, "UUoooUUUUUUUUUU"), (20, "zzZ")],
        21: [(5, "UUUoUUUUUUUUUUUUUU")],
        22: [(5, "u" * 18)],
        23: [(5, "o" * 18)],
    }, bard)
    rider = {"P": "#7f8ea6", "p": "#55617a", "v": OUTLINE, "o": "#d9a92c",
             "L": "#7f8ea6", "B": "#55617a", "g": "#3c4558", "r": "#a4372a"}
    c.spans(merge({
        1: [(10, "ooo")],
        2: [(10, "PPPP")],
        3: [(9, "PPPPPP")],
        4: [(9, "pPPvvv")],
        5: [(9, "pPPPPP")],
        6: [(10, "pPPP")],
        7: [(8, "oPPPPPPo")],
        8: [(9, "pPPPPPPP")],
        9: [(9, "pPPPPPPP")],
        10: [(9, "pPPPPP")],
        11: [(9, "pPPPPP")],
        12: [(9, "oooooo")],
        13: [(9, "pPPPPP")],
        14: [(9, "pPPPPP")],
    }, RIDER_LEG), rider)
    # Long spear, couched under the arm, rising toward the front.
    c.line(5, 13, 25, 5, "#a07a4a")
    c.line(26, 4, 29, 3, "#d8dde6")
    c.set(26, 5, "#d8dde6")
    c.spans({8: [(16, "gg")], 9: [(16, "g")]}, rider)
    return c.finish()


# --------------------------------------------------------------------------
# Goblins. Facing right (the renderer flips them toward the castle).
#   g skin, d skin shade, y eye, p pupil, m mouth, t tooth, l leather, c cloth
# --------------------------------------------------------------------------

GOBLIN = {
    9: [(13, "ggggg")],
    10: [(11, "ggggggggg")],
    11: [(4, "gg"), (10, "ggggggggggg")],
    12: [(5, "gggg"), (9, "ggggggggdddgg")],
    13: [(7, "ggggggggggyyggg")],
    14: [(9, "ggggggggypgggggg")],
    15: [(10, "ggggggggggdddd")],
    16: [(10, "gggggggmmmtm")],
    17: [(11, "gggggggggd")],
    18: [(10, "dllllllg")],
    19: [(9, "ddllllllg")],
    20: [(9, "ddlllllll")],
    21: [(9, "ddllllll")],
    22: [(9, "d"), (11, "cccccc")],
    23: [(11, "cccccc")],
    24: [(10, "ddc"), (14, "cgg")],
    25: [(10, "dd"), (15, "gg")],
    26: [(10, "dd"), (15, "gg")],
    27: [(10, "dd"), (15, "gg")],
    28: [(10, "dd"), (15, "gg")],
    29: [(10, "ddd"), (15, "ggg")],
}


def goblin_infantry():
    c = Canvas(32, 32)
    skin = {"g": "#6aa33f", "d": "#3e6b28", "y": "#f0cf5a", "p": OUTLINE,
            "m": "#2a1820", "t": "#f2ead8", "l": "#7a5a36", "c": "#a08a5a"}
    c.spans(GOBLIN, skin)
    gear = {"C": "#7a5a36", "n": "#b9c4d4", "k": "#5c4326", "g": "#6aa33f",
            "i": "#3a2a18", "W": "#a07a4a", "w": "#7a5a36", "o": "#8e897f"}
    c.spans({
        4: [(26, "CCC")],
        5: [(25, "CCCCC")],
        6: [(25, "CnCCC")],
        7: [(25, "CCCnC")],
        8: [(25, "CCCCC")],
        9: [(25, "CnCCC")],
        10: [(26, "CCC")],
        17: [(25, "ggg")],
        18: [(18, "gggggggg")],
        # crude round wooden shield
        20: [(18, "iii")],
        21: [(17, "iWWWi")],
        22: [(16, "iWWWwwi")],
        23: [(16, "iWWowwi")],
        24: [(16, "iWwwwwi")],
        25: [(17, "iwwwi")],
        26: [(18, "iii")],
    }, gear)
    c.spans(rows(11, 16, [(26, "kk")]), gear)
    return c.finish()


def goblin_archer():
    c = Canvas(32, 32)
    skin = {"g": "#5f9638", "d": "#386024", "y": "#f0cf5a", "p": OUTLINE,
            "m": "#2a1820", "t": "#f2ead8", "l": "#5c4326", "c": "#8a7a52"}
    c.spans(GOBLIN, skin)
    gear = {"o": "#6b4f2f", "O": "#4c3a22", "q": "#7a5a36", "Q": "#5c4326",
            "w": "#e6e0cc", "B": "#a07a4a", "g": "#5f9638"}
    c.spans({
        # tattered hood hugging the skull, ragged at the nape
        8: [(13, "ooooo")],
        9: [(11, "ooooooooo")],
        10: [(10, "oooooooooo")],
        11: [(9, "Ooooooooo")],
        12: [(9, "Oooooo")],
        13: [(9, "Ooooo")],
        14: [(9, "Oooo")],
        15: [(10, "Ooo")],
        16: [(10, "Oo")],
        17: [(11, "O")],
    }, gear)
    c.spans({14: [(5, "w"), (7, "w")], 15: [(5, "qqQ")], 16: [(5, "qqQ")],
             17: [(6, "qqQ")], 18: [(6, "qqQ")], 19: [(7, "qQ")],
             20: [(7, "qQ")]}, gear)
    # bow held forward
    c.spans({13: [(25, "B")], 14: [(26, "B")], 15: [(27, "B")], 16: [(28, "B")],
             22: [(28, "B")], 23: [(27, "B")], 24: [(26, "B")], 25: [(25, "B")]},
            gear)
    c.spans(rows(17, 21, [(29, "B")]), gear)
    c.spans({19: [(17, "g" * 12)]}, gear)
    c.outline()
    # The string is laid over the outline so the bow reads as open.
    c.spans(rows(14, 18, [(25, "w")]), gear)
    c.spans(rows(20, 24, [(25, "w")]), gear)
    return c.finish(outline=False)


def siege_ram():
    c = Canvas(32, 32)
    wood_hi, wood, wood_lo, wood_dk = "#a07a4a", "#7a5a36", "#5c4326", "#3a2a18"
    iron_hi, iron, iron_lo = "#c2cfdf", "#8fa2bd", "#5a6a84"
    rope = "#c9b07a"
    # posts + chassis
    for x in (4, 25):
        c.rect(x, 13, x + 1, 21, wood_lo)
        c.vline(x, 13, 21, wood)
    c.rect(2, 21, 28, 22, wood_lo)
    c.hline(2, 28, 21, wood)
    # suspended log with iron head
    c.rect(1, 15, 26, 18, wood)
    c.hline(1, 26, 15, wood_hi)
    c.hline(1, 26, 18, wood_lo)
    for x in (6, 13, 20):
        c.vline(x, 15, 18, iron_lo)
    c.rect(26, 14, 29, 19, iron)
    c.vline(30, 15, 18, iron)
    c.hline(26, 29, 14, iron_hi)
    c.set(30, 15, iron_hi)
    c.hline(26, 29, 19, iron_lo)
    c.set(30, 18, iron_lo)
    c.vline(26, 14, 19, iron_lo)
    # ropes from the roof to the log
    for x in (9, 17):
        c.vline(x, 13, 18, rope)
    # peaked roof
    for i, y in enumerate(range(5, 13)):
        half = round(2 + i * 11 / 7)
        tone = wood if i % 2 == 0 else wood_lo
        c.hline(15 - half, 15 + half, y, tone)
    c.hline(13, 17, 5, wood_hi)
    c.hline(2, 28, 12, wood_dk)
    for x in (8, 15, 22):
        top = 5 + max(0, math.ceil((abs(x - 15) - 2) * 7 / 11))
        c.vline(x, top, 11, iron_lo)
    # wheels
    for cx in (8, 23):
        c.disc(cx, 25.5, 4, wood_dk)
        c.disc(cx, 25.5, 3, wood)
        c.hline(cx - 3, cx + 3, 25, wood_lo)
        c.hline(cx - 3, cx + 3, 26, wood_lo)
        c.vline(cx, 22, 29, wood_lo)
        c.rect(cx, 25, cx, 26, iron)
    return c.finish()


# --------------------------------------------------------------------------
# Structures (drawn at half their logical size, then upscaled 2x).
# --------------------------------------------------------------------------

STONE_HI, STONE, STONE_LO, STONE_DK = "#b3ada0", "#8e897f", "#6a665f", "#4a4743"


def stone_block(c, x0, y0, x1, y1, rnd, shade=2):
    """Lit-from-the-left masonry block with a sparse suggestion of bricks."""
    c.rect(x0, y0, x1, y1, STONE)
    c.vline(x0, y0, y1, STONE_HI)
    c.rect(x1 - shade + 1, y0, x1, y1, STONE_LO)
    row = 0
    for y in range(y0 + 4, y1 - 1, 5):
        offset = 2 if row % 2 else 5
        for x in range(x0 + offset, x1 - shade - 4, 8):
            if rnd.random() < 0.6:
                c.hline(x, x + 4, y, STONE_LO)
                c.set(x, y - 1, STONE_LO)
                c.hline(x + 1, x + 3, y + 1, STONE_HI)
        row += 1


def merlons(c, x0, x1, y0, y1, width, gap):
    x = x0
    while x + width - 1 <= x1:
        c.rect(x, y0, x + width - 1, y1, STONE)
        c.vline(x, y0, y1, STONE_HI)
        c.vline(x + width - 1, y0, y1, STONE_LO)
        x += width + gap


def castle():
    c = Canvas(112, 112)
    rnd = random.Random(11)
    ground = 110
    blue, blue_dk, gold, gold_hi = "#3f5f9e", "#2a4070", "#d9a92c", "#f0cf5a"
    dark = "#1f1a22"

    # left turret
    stone_block(c, 3, 46, 18, ground, rnd)
    c.rect(2, 46, 19, 48, STONE_HI)
    c.hline(2, 19, 49, STONE_DK)
    merlons(c, 2, 19, 40, 45, 4, 3)
    c.rect(10, 60, 11, 68, dark)

    # curtain wall
    stone_block(c, 19, 60, 36, ground, rnd, shade=1)
    c.hline(19, 36, 60, STONE_HI)
    merlons(c, 20, 35, 55, 59, 4, 2)
    c.rect(27, 74, 28, 82, dark)
    c.vline(19, 50, ground, STONE_DK)

    # gatehouse (right)
    stone_block(c, 72, 52, 108, ground, rnd, shade=3)
    c.rect(71, 52, 109, 54, STONE_HI)
    c.hline(71, 109, 55, STONE_DK)
    merlons(c, 71, 109, 46, 51, 4, 3)
    c.rect(78, 62, 79, 69, dark)
    c.rect(100, 62, 101, 69, dark)
    # gate arch + portcullis
    for y in range(74, ground + 1):
        for x in range(79, 101):
            inside = y >= 86 or (x - 89.5) ** 2 + (y - 86) ** 2 <= 11.5 ** 2
            if not inside:
                continue
            inner = (y >= 86 and 81 <= x <= 98) or (x - 89.5) ** 2 + (y - 86) ** 2 <= 9.5 ** 2
            c.set(x, y, dark if inner and 81 <= x <= 98 else STONE_HI)
    for x in range(82, 99, 4):
        c.vline(x, 78 if 85 <= x <= 94 else 82, ground, "#5a6a84")
    for y in range(82, ground, 6):
        c.hline(81, 98, y, "#5a6a84")
    for x in range(82, 99, 4):
        c.set(x, ground, "#8fa2bd")

    # central keep
    stone_block(c, 36, 20, 72, ground, rnd, shade=3)
    c.vline(36, 26, ground, STONE_HI)
    c.vline(35, 56, ground, STONE_DK)
    c.vline(73, 47, ground, STONE_DK)
    c.rect(34, 20, 74, 23, STONE_HI)
    c.hline(34, 74, 24, STONE)
    c.hline(34, 74, 25, STONE_DK)
    merlons(c, 34, 74, 13, 19, 5, 4)
    c.rect(41, 38, 42, 46, dark)
    c.rect(66, 38, 67, 46, dark)
    # arched window
    c.rect(51, 68, 57, 80, dark)
    c.hline(52, 56, 67, dark)
    c.hline(50, 58, 81, STONE_HI)
    c.vline(54, 67, 80, STONE_LO)
    # banner: blue with a gold emblem
    c.hline(45, 63, 32, gold)
    c.set(45, 33, gold)
    c.set(63, 33, gold)
    for y in range(33, 61):
        for x in range(47, 62):
            notch = y - 54
            if notch > 0 and abs(x - 54) < notch:
                continue
            c.set(x, y, blue_dk if x >= 60 else blue)
    c.hline(47, 61, 33, blue_dk)
    c.hline(47, 61, 36, gold)
    for d in range(0, 5):
        c.hline(54 - d, 54 + d, 40 + d, gold)
        c.hline(54 - d, 54 + d, 48 - d, gold)
    c.rect(53, 43, 55, 45, blue_dk)
    c.set(54, 44, gold_hi)
    # flag on the keep
    c.vline(54, 3, 12, "#5c4326")
    c.set(54, 2, gold)
    for i in range(6):
        c.hline(55, 64 - i * 2, 3 + i, blue if i < 4 else blue_dk)

    # plinth
    c.rect(2, 105, 109, ground, STONE_LO)
    c.hline(2, 109, 105, STONE_HI)
    c.rect(81, 105, 98, ground, dark)
    for x in range(82, 99, 4):
        c.vline(x, 105, ground, "#5a6a84")
        c.set(x, ground, "#8fa2bd")
    for x in range(8, 108, 13):
        if not 78 <= x <= 100:
            c.vline(x, 106, ground, STONE_DK)
    return c.finish()


def wall():
    c = Canvas(40, 72)
    hi, a, b, lo, dk = "#a07a4a", "#7a5a36", "#6b4f2f", "#4c3a22", "#3a2a18"
    rope, rope_lo = "#c9b07a", "#9a8455"
    iron_hi, iron, iron_lo = "#c2cfdf", "#8fa2bd", "#5a6a84"
    tops = [7, 3, 8, 4, 6]
    rnd = random.Random(5)
    for i, top in enumerate(tops):
        x0 = 2 + i * 7
        base = a if i % 2 == 0 else b
        for k in range(4):  # sharpened tip
            half = k
            c.hline(x0 + 3 - half, x0 + 3 + half, top + k, base)
            c.set(x0 + 3 - half, top + k, hi)
            if k:
                c.set(x0 + 3 + half, top + k, lo)
        c.rect(x0, top + 4, x0 + 6, 70, base)
        c.vline(x0 + 1, top + 4, 70, hi)
        c.rect(x0 + 5, top + 4, x0 + 6, 70, lo)
        c.vline(x0, top + 4, 70, dk)
        for _ in range(4):  # wood grain
            gy = rnd.randrange(top + 8, 64)
            c.vline(x0 + rnd.choice((2, 3, 4)), gy, gy + rnd.randrange(2, 5), lo)
    c.vline(37, 12, 70, dk)
    for y0 in (18, 31):  # rope lashings
        for x in range(2, 38):
            c.set(x, y0, rope)
            c.set(x, y0 + 1, rope if (x + y0) % 3 else rope_lo)
            c.set(x, y0 + 2, rope_lo)
    for y0 in (46, 60):  # iron bands
        c.rect(2, y0, 37, y0 + 3, iron)
        c.hline(2, 37, y0, iron_hi)
        c.hline(2, 37, y0 + 3, iron_lo)
        for i in range(5):
            c.set(5 + i * 7, y0 + 1, iron_hi)
            c.set(5 + i * 7, y0 + 2, iron_lo)
    return c.finish()


def tower():
    c = Canvas(48, 88)
    rnd = random.Random(3)
    hi, a, b, lo, dk = "#a07a4a", "#7a5a36", "#6b4f2f", "#4c3a22", "#3a2a18"
    # stone base (slightly flared)
    for y in range(62, 87):
        flare = (y - 62) // 9
        c.hline(10 - flare, 37 + flare, y, STONE)
        c.set(10 - flare, y, STONE_HI)
        c.hline(36 + flare, 37 + flare, y, STONE_LO)
    for y in range(66, 85, 5):
        offset = 13 if (y // 5) % 2 else 17
        for x in range(offset, 33, 8):
            if rnd.random() < 0.75:
                c.hline(x, x + 4, y, STONE_LO)
                c.set(x, y - 1, STONE_LO)
    c.hline(10, 37, 62, STONE_HI)
    c.hline(7, 40, 86, STONE_DK)
    # wooden body
    c.rect(13, 28, 34, 61, a)
    for x in range(13, 35, 4):
        c.vline(x, 28, 61, lo)
    c.vline(14, 28, 61, hi)
    c.rect(33, 28, 34, 61, lo)
    c.line(14, 30, 33, 59, dk)
    c.line(33, 30, 14, 59, dk)
    c.rect(13, 44, 34, 45, b)
    c.hline(13, 34, 46, dk)
    c.rect(22, 34, 25, 41, "#1f1a22")
    c.hline(21, 26, 42, hi)
    # brackets under the platform
    for k in range(6):
        c.hline(7 + k, 12, 28 + k, lo)
        c.hline(35, 40 - k, 28 + k, lo)
    # platform + parapet
    c.rect(5, 24, 42, 27, b)
    c.hline(5, 42, 24, hi)
    c.hline(5, 42, 27, dk)
    c.rect(5, 17, 42, 23, a)
    c.hline(5, 42, 17, hi)
    for x in range(5, 43, 5):
        c.vline(x, 17, 23, lo)
    c.rect(41, 17, 42, 23, lo)
    for x0 in (5, 14, 29, 38):
        c.rect(x0, 12, x0 + 4, 16, a)
        c.vline(x0, 12, 16, hi)
        c.vline(x0 + 4, 12, 16, lo)
    # tiny archer silhouette
    sil = "#232a44"
    c.rect(22, 3, 24, 5, sil)
    c.rect(21, 6, 25, 9, sil)
    c.rect(22, 10, 24, 16, sil)
    c.hline(25, 27, 7, sil)
    for y, x in ((3, 26), (4, 27), (5, 28), (6, 28), (7, 28), (8, 28), (9, 28),
                 (10, 27), (11, 26)):
        c.set(x, y, "#5c4326")
    return c.finish()


# --------------------------------------------------------------------------
# Background (600x300 -> 1200x600).
# --------------------------------------------------------------------------

BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))


def banded(stops, t, x, y):
    """Picks a colour from stops with ordered dither around band edges."""
    v = max(0.0, min(0.999, t)) * (len(stops) - 1)
    i = int(v)
    f = (v - i - 0.5) * 2.5 + 0.5
    if f > (BAYER[y % 4][x % 4] + 0.5) / 16:
        i += 1
    return stops[min(i, len(stops) - 1)]


def background():
    w, h = 600, 300
    img = Image.new("RGB", (w, h))
    px = img.load()
    rnd = random.Random(42)
    rgb = lambda s: rgba(s)[:3]

    sky = [rgb(s) for s in ("#0f1433", "#141a40", "#1b1f4f", "#24245e", "#30296c",
                            "#3e2f79", "#4f3784", "#613f8b", "#754a8f", "#8a5591")]
    horizon = 226
    for y in range(h):
        for x in range(w):
            px[x, y] = banded(sky, y / horizon, x, y)

    for _ in range(70):  # a few stars
        x, y = rnd.randrange(w), rnd.randrange(0, 125)
        px[x, y] = rgb("#e8e6ff") if rnd.random() < 0.5 else rgb("#9d9bd0")
    for _ in range(6):
        x, y = rnd.randrange(4, w - 4), rnd.randrange(6, 90)
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            px[x + dx, y + dy] = rgb("#ffffff") if (dx, dy) == (0, 0) else rgb("#b9b6ea")

    def mountains(seed, base, count, hmin, hmax, smin, smax, fill, lit):
        r = random.Random(seed)
        peaks = [(r.uniform(-30, w + 30), r.uniform(hmin, hmax),
                  r.uniform(smin, smax), r.uniform(smin, smax)) for _ in range(count)]
        for x in range(w):
            elev, left = 0.0, False
            for cx, ph, sl, sr in peaks:
                e = ph - (sl if x < cx else sr) * abs(x - cx)
                if e > elev:
                    elev, left = e, x < cx
            top = int(base - elev + ((x * 13) % 7 < 2))
            for y in range(top, h):
                depth = y - top
                on_face = left and depth < elev * 0.45 + (x * 7 + y * 3) % 5
                px[x, y] = lit if on_face else fill

    mountains(8, 200, 11, 38, 82, 0.55, 1.0, rgb("#3a2f6b"), rgb("#4b3e82"))
    mountains(21, 208, 9, 20, 50, 0.35, 0.7, rgb("#272150"), rgb("#322960"))

    def hills(base, parts):
        return [base + sum(a * math.sin(x / wl + ph) for a, wl, ph in parts)
                for x in range(w)]

    def rolling(heights, fill, rim):
        for x in range(w):
            top = int(heights[x])
            px[x, top] = rim
            for y in range(top + 1, h):
                px[x, y] = fill

    rolling(hills(206, ((9, 70, 0.4), (4, 31, 2.0))), rgb("#1d463f"), rgb("#28574c"))
    rolling(hills(215, ((7, 95, 3.1), (3, 27, 0.9))), rgb("#245a3a"), rgb("#2f6e46"))

    # Foreground field the troops stand on (feet are at y=225..235 here).
    field = [rgb(s) for s in ("#2f6b36", "#2b6233", "#27592f", "#23502b",
                              "#1f4727", "#1b3e23")]
    edge = hills(221, ((1.6, 60, 1.2), (0.8, 23, 0.3)))
    for x in range(w):
        top = int(edge[x])
        px[x, top] = rgb("#3d8244")
        for y in range(top + 1, h):
            px[x, y] = banded(field, (y - top) / (h - top), x, y)
    for _ in range(420):
        x, y = rnd.randrange(w), rnd.randrange(228, h - 2)
        tone = rgb("#3d8244") if rnd.random() < 0.55 else rgb("#173a20")
        px[x, y] = tone
        if rnd.random() < 0.5:
            px[x, y + 1] = tone
    return img.resize((w * 2, h * 2), Image.NEAREST)


SPRITES = {
    "light-cavalry": light_cavalry,
    "mounted-archer": mounted_archer,
    "heavy-cavalry": heavy_cavalry,
    "goblin-infantry": goblin_infantry,
    "goblin-archer": goblin_archer,
    "siege-ram": siege_ram,
    "castle": castle,
    "wall": wall,
    "tower": tower,
}


def contact_sheet(images, bg):
    """Preview: every sprite 4x on a strip of the background field colour."""
    scale = 4
    pad = 12
    width = sum(i.width * scale + pad for i in images.values()) + pad
    height = max(i.height for i in images.values()) * scale + pad * 2
    sheet = Image.new("RGBA", (width, height), (44, 98, 52, 255))
    x = pad
    for image in images.values():
        big = image.resize((image.width * scale, image.height * scale), Image.NEAREST)
        sheet.paste(big, (x, height - pad - big.height), big)
        x += big.width + pad
    return sheet


def main(argv):
    if len(argv) < 2:
        raise SystemExit(__doc__)
    out = argv[1]
    os.makedirs(out, exist_ok=True)
    images = {}
    for name, draw in SPRITES.items():
        images[name] = draw()
        images[name].save(os.path.join(out, f"{name}.png"))
        print(f"raw {name} {images[name].size}")
    bg = background()
    bg.save(os.path.join(out, "background.png"))
    print(f"raw background {bg.size}")
    if "--sheet" in argv:
        units = {k: v for k, v in images.items() if v.size == (64, 64)}
        contact_sheet(units, bg).save(os.path.join(out, "_sheet_units.png"))
        rest = {k: v for k, v in images.items() if v.size != (64, 64)}
        contact_sheet(rest, bg).save(os.path.join(out, "_sheet_structures.png"))


if __name__ == "__main__":
    main(sys.argv)
