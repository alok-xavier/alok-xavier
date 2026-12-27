"""Draws the misty hills on the profile page: python art/hills.py

Each character gets its own x position, so the picture lines up in any font.
"""
import math, pathlib

COLS, ROWS, CW, RH, SIZE = 120, 17, 7, 11.5, 11
CREST = '#+-.'            # the outline, by how much of the cell the ridge fills
FADE = '#*+=-:.'          # a ridge is dense at its crest and dissolves into mist below
THEMES = {'light': ['#d1d9e0', '#afb8c1', '#818b98'], 'dark': ['#2f353d', '#484f58', '#7d8590']}

def wave(x, *parts):
    return sum(a * math.sin(x * f + p) for a, f, p in parts)

def peak(x, at, height, width):
    return height * math.exp(-abs((x - at) / width) ** 1.5)

RIDGES = [                # far to near: height of the crest, in rows from the top
    lambda x: 7.5 - peak(x, 38, 6.6, 13) - peak(x, 62, 3.6, 10) - peak(x, 101, 4.6, 14) + wave(x, (.35, .41, 1.0)),
    lambda x: 11.5 - peak(x, 8, 5.6, 14) - peak(x, 78, 5.2, 15) - peak(x, 116, 3.2, 9) + wave(x, (.4, .33, .3)),
    lambda x: 15.6 - peak(x, 30, 3.8, 17) - peak(x, 102, 4.4, 16) + wave(x, (.35, .37, 2.0)),
]

grid = {}
for layer, crest in enumerate(RIDGES):
    for c in range(COLS):
        top = crest(c)
        for r in range(max(0, math.floor(top)), ROWS):
            step = int((r - top) * 1.5)
            ch = CREST[int((top - r) * 4)] if r < top else FADE[step] if step < len(FADE) else ' '
            grid[r, c] = (layer, ch)

w, h = COLS * CW, ROWS * RH + 6
for theme, tones in THEMES.items():
    out = []
    for layer, tone in enumerate(tones):
        rows = []
        for r in range(ROWS):
            cells = [(c, grid[r, c][1]) for c in range(COLS) if grid.get((r, c), (9, ' '))[0] == layer and grid[r, c][1] != ' ']
            if cells:
                xs = ' '.join(f'{c * CW + CW / 2:g}' for c, _ in cells)
                rows.append(f'<text y="{(r + 1) * RH:g}" x="{xs}">{"".join(ch for _, ch in cells)}</text>')
        out.append(f'<g fill="{tone}">{"".join(rows)}</g>')
    (pathlib.Path(__file__).parent / f'hills-{theme}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w:g}" height="{h:g}" role="img">'
        f'<title>Misty hills, drawn in text characters</title>'
        f'<g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="{SIZE}" text-anchor="middle">{"".join(out)}</g></svg>\n',
        encoding='utf-8', newline='\n')
for r in range(ROWS):
    print(''.join(grid.get((r, c), (0, ' '))[1] for c in range(COLS)))
