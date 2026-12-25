"""Small Cytron Education logo for the home screen header (logo.SMALL in editor/logo.ts).

Usage: python tools/make-small-logo.py [preview.png]
At 72 px wide the logo's thin orange word "Education" turns into a blur, so this keeps
the blue "Cytron" artwork (scaled from tools/logo-small.png, nearest of white / blue)
and writes "EDUCATION" underneath in the 3x5 pixel font, in Cytron orange, where the
original word sits. Prints the img`` literal (8 = Cytron blue, 4 = Cytron orange).
"""
import sys, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
WIDTH = 72
WHITE, BLUE = (255, 255, 255), (0x0F, 0xA6, 0xDD)
FONT = {   # 3x5 glyphs, 15 bits, top row first (same font as the copyright line)
    "E": 0x79A7, "D": 0x6B6E, "U": 0x5B6F, "C": 0x3923, "A": 0x2BED, "T": 0x7492, "I": 0x7497, "O": 0x2B6A, "N": 0x6B6D,
}

im = Image.open(os.path.join(HERE, "logo-small.png")).convert("RGBA")
im = Image.alpha_composite(Image.new("RGBA", im.size, WHITE + (255,)), im).convert("RGB")
im = im.crop(im.point(lambda v: 255 if v < 240 else 0).convert("L").getbbox())
px = im.load()
orange = [im.width, im.height, 0, 0]
for y in range(im.height):
    for x in range(im.width):
        r, g, b = px[x, y]
        if r > 180 and b < 150:          # orange: note where it is, then remove it
            orange = [min(orange[0], x), min(orange[1], y), max(orange[2], x), max(orange[3], y)]
            px[x, y] = WHITE
h = round(im.height * WIDTH / im.width)
small = im.resize((WIDTH, h), Image.BOX)
rows = [["8" if sum((a - b) ** 2 for a, b in zip(small.getpixel((x, y)), BLUE)) < sum((a - b) ** 2 for a, b in zip(small.getpixel((x, y)), WHITE)) else "." for x in range(WIDTH)] for y in range(h)]
x = round(orange[0] * WIDTH / im.width)
for ch in "EDUCATION":
    g = FONT[ch]
    for r in range(5):
        for k in range(3):
            if (g >> (14 - r * 3 - k)) & 1: rows[h - 5 + r][x + k] = "4"
    x += 4
print("    export const SMALL = img`")
for r in rows: print("        " + " ".join(r))
print("    `")
if len(sys.argv) > 1:
    col = {".": WHITE, "8": BLUE, "4": (0xF4, 0x9A, 0x19)}
    p = Image.new("RGB", (WIDTH, h))
    for y in range(h):
        for x in range(WIDTH): p.putpixel((x, y), col[rows[y][x]])
    p.resize((WIDTH * 6, h * 6), Image.NEAREST).save(sys.argv[1])
print("// %dx%d" % (WIDTH, h), file=sys.stderr)
