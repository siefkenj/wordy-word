"""Cuts a sheet of theme backgrounds into pictures that widen to any screen.

The sheet holds tall panels, one per theme, in the order of THEME_IDS (src/store/wheelSlice.ts), row by row.
A panel is narrower than most screens, and its characters and scenery reach across it, so it can't simply
be stretched. Instead each panel is split in two along a seam: a line from top to bottom that winds through
the plainest background, around the characters (the cheapest path through the picture's detail, as in
seam carving). The game pins the left piece to the screen's left edge and the right piece to its right
edge (App.css, .theme-backdrop); the gap between them is filled, row by row, with the background colour
along the seam, smoothed top to bottom. Each piece fades out over a few pixels past the seam, into that fill.

For each theme this writes public/backgrounds/<theme>-left.webp and -right.webp (the panel, transparent
past the seam) and <theme>-fill.png (two columns: the fill's colour each side of the gap, in each row). The fill
is lossless, since compression blocks would show once stretched; so are the pieces, unless the picture is a
JPEG (it has lost detail already, and keeping its noise exactly would make the pieces several times larger).

The sheets are kept in art/ (committed, but not part of the web app): art/backgrounds.png is the one the
game uses; art/backgrounds-plain.png is an earlier, plainer set. A theme can instead have a picture of its own,
art/background-<theme>.jpg (or .png), at any size; it takes the place of that theme's panel in the sheet.

Needs Pillow (pip install pillow). Run when the backgrounds change:
  python3 scripts/build-backgrounds.py art/backgrounds.png
  python3 scripts/build-backgrounds.py art/backgrounds.png --seams seams/   (also draws each seam, into seams/)
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

THEME_IDS = ['lightning', 'hearts', 'plant', 'animal', 'mineral', 'fire', 'water', 'frost']
COLUMNS, ROWS = 4, 2
# The seam keeps this far (a share of the width) from the panel's sides.
MARGIN = 0.12
# Sizes below are in pixels of a sheet panel (this tall); a picture of another size scales them to its height.
PANEL_HEIGHT = 768
# How much brightness above the surroundings counts, against edges; and how far the seam keeps from either.
GLOW_WEIGHT = 3
SPREAD = 9
# The surroundings a pixel's brightness is measured against.
SURROUNDINGS = 40
# Each piece fades into the fill over this many pixels past the seam.
FEATHER = 10
# The fill: sampled this many pixels to each side of the seam, at this share of the way from darkest to
# brightest, and smoothed top to bottom over this many pixels.
SAMPLE = 16
BACKGROUND_SHARE = 0.3
SMOOTH = 18
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'backgrounds'


def px(panel: Image.Image, size: float) -> int:
    """A size in sheet-panel pixels, in this panel's pixels."""
    return max(1, round(size * panel.height / PANEL_HEIGHT))


def detail(panel: Image.Image) -> list[list[float]]:
    """How much is going on around each pixel, spread out so the seam keeps its distance: edges in any colour,
    and brightness above the surroundings (the characters glow, and some of them are smooth inside)."""
    w, h = panel.size
    edges = [band.filter(ImageFilter.GaussianBlur(1.5 * panel.height / PANEL_HEIGHT)).filter(ImageFilter.FIND_EDGES) for band in panel.split()]
    edge = [a + b + c for a, b, c in zip(*(e.tobytes() for e in edges))]
    luma = panel.convert('L')
    surroundings = luma.filter(ImageFilter.GaussianBlur(px(panel, SURROUNDINGS))).tobytes()
    glow = [max(0, a - b) for a, b in zip(luma.tobytes(), surroundings)]
    total = Image.new('L', (w, h))
    total.putdata([min(255, e + GLOW_WEIGHT * g) for e, g in zip(edge, glow)])
    flat = list(total.filter(ImageFilter.GaussianBlur(px(panel, SPREAD))).tobytes())
    return [flat[y * w : (y + 1) * w] for y in range(h)]


def find_seam(panel: Image.Image) -> list[int]:
    """The column the seam passes in each row: the path, moving at most one column per row, crossing the least detail."""
    w, h = panel.size
    energy = detail(panel)
    lo, hi = round(w * MARGIN), round(w * (1 - MARGIN))
    inf = float('inf')
    cost = [[inf] * w for _ in range(h)]
    step = [[0] * w for _ in range(h)]
    for x in range(lo, hi):
        cost[0][x] = energy[0][x]
    for y in range(1, h):
        above, row, here = cost[y - 1], energy[y], cost[y]
        for x in range(lo, hi):
            best, dx = above[x], 0
            if above[x - 1] < best:
                best, dx = above[x - 1], -1
            if above[x + 1] < best:
                best, dx = above[x + 1], 1
            here[x] = best + row[x]
            step[y][x] = dx
    x = min(range(lo, hi), key=lambda c: cost[h - 1][c])
    seam = [0] * h
    for y in range(h - 1, -1, -1):
        seam[y] = x
        x += step[y][x]
    return seam


def fill_columns(panel: Image.Image, seam: list[int]) -> Image.Image:
    """The background colour on each side of the seam, row by row: two columns, which the game stretches into a
    gradient across the gap. Each is a darker-than-middle pick, no brighter than the row's own background (bright
    things near the seam would otherwise streak across the screen), smoothed top to bottom."""
    pixels = panel.load()
    w, h = panel.size
    sample = px(panel, SAMPLE)
    out = Image.new('RGB', (2, h))
    luma = lambda p: 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]
    for y, s in enumerate(seam):
        # The row's own background, as a cap: where the seam passes through a glow, the glow mustn't streak.
        row = sorted((pixels[c, y] for c in range(w)), key=luma)
        cap = row[int(len(row) * BACKGROUND_SHARE)]
        for side, columns in enumerate((range(max(0, s - sample), s - 1), range(s + 2, min(w, s + sample + 1)))):
            near = sorted((pixels[c, y] for c in columns), key=luma)
            pick = near[int(len(near) * BACKGROUND_SHARE)]
            out.putpixel((side, y), min(pick, cap, key=luma))
    return out.filter(ImageFilter.GaussianBlur((0, px(panel, SMOOTH))))


def pieces(panel: Image.Image, seam: list[int]) -> tuple[Image.Image, Image.Image]:
    """The panel twice: opaque left of the seam (fading out past it), and opaque right of it."""
    w, h = panel.size
    feather = px(panel, FEATHER)
    left, right = [], []
    for s in seam:
        # 255 well left of the seam, 0 a feather's width past it; the right piece mirrors that.
        left += [round(255 * min(1, max(0, (s + feather - x) / (2 * feather)))) for x in range(w)]
        right += [round(255 * min(1, max(0, (x - s + feather) / (2 * feather)))) for x in range(w)]
    left_mask, right_mask = Image.new('L', (w, h)), Image.new('L', (w, h))
    left_mask.putdata(left)
    right_mask.putdata(right)
    left, right = left_mask, right_mask
    a, b = panel.copy(), panel.copy()
    a.putalpha(left)
    b.putalpha(right)
    return a, b


def main() -> None:
    args = sys.argv[1:]
    seams_path = None
    if '--seams' in args:
        i = args.index('--seams')
        seams_path = args[i + 1]
        del args[i : i + 2]
    if len(args) != 1:
        sys.exit('usage: python3 scripts/build-backgrounds.py art/backgrounds.png [--seams seams/]')
    sheet = Image.open(args[0]).convert('RGB')
    pw, ph = sheet.width // COLUMNS, sheet.height // ROWS
    OUT.mkdir(parents=True, exist_ok=True)
    if seams_path:
        Path(seams_path).mkdir(parents=True, exist_ok=True)
    for i, theme in enumerate(THEME_IDS):
        own = [p for p in (ROOT / 'art').glob(f'background-{theme}.*') if p.suffix.lower() in ('.jpg', '.jpeg', '.png')]
        if own:
            panel = Image.open(own[0]).convert('RGB')
        else:
            x0, y0 = (i % COLUMNS) * pw, (i // COLUMNS) * ph
            panel = sheet.crop((x0, y0, x0 + pw, y0 + ph))
        seam = find_seam(panel)
        if seams_path:
            marked = panel.copy()
            ImageDraw.Draw(marked).line([(x, y) for y, x in enumerate(seam)], fill=(255, 255, 0), width=px(panel, 2))
            marked.save(Path(seams_path) / f'{theme}.png')
        left, right = pieces(panel, seam)
        quality = {'quality': 92, 'alpha_quality': 100} if own and own[0].suffix.lower() in ('.jpg', '.jpeg') else {'lossless': True}
        left.save(OUT / f'{theme}-left.webp', 'WEBP', method=6, **quality)
        right.save(OUT / f'{theme}-right.webp', 'WEBP', method=6, **quality)
        fill_columns(panel, seam).save(OUT / f'{theme}-fill.png', optimize=True)
        size = sum((OUT / f'{theme}-{part}').stat().st_size for part in ('left.webp', 'right.webp', 'fill.png'))
        source = own[0].name if own else 'sheet'
        print(f'{theme} ({source}, {panel.width}x{panel.height}): seam from column {seam[0]} to {seam[-1]}, {size // 1024} KB')


main()
