"""Draws the misty hills on the profile page: python art/hills.py

The ridgelines stand still and the mist between them drifts, as a loop of still frames.
Each character gets its own x position, so the picture lines up in any font.
People who ask their device for less motion see the first frame only.
"""
import math, pathlib

COLS, ROWS, CW, RH, SIZE = 120, 17, 7, 11.5, 11
FRAMES, SECONDS = 48, 16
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

def mist(c, r, layer, t):
    """How much thicker or thinner the mist is here. Whole turns of t, so the loop has no seam."""
    a = math.tau * t / FRAMES
    return (1.3 * math.sin(.10 * c + .55 * r + 2.1 * layer - a)
            + .9 * math.sin(.17 * c - .40 * r + 1.3 * layer - 2 * a)
            + .5 * math.sin(.31 * c + .80 * r - 3 * a))

def frame(t):
    grid = {}
    for layer, crest in enumerate(RIDGES):
        for c in range(COLS):
            top = crest(c)
            for r in range(max(0, math.floor(top)), ROWS):
                depth = r - top
                if depth < 0:
                    ch = CREST[int(-depth * 4)]
                else:
                    hold = min(1, max(0, depth - .8))       # the crest itself never moves
                    step = max(0, int(depth * 1.5 + hold * mist(c, r, layer, t)))
                    ch = FADE[step] if step < len(FADE) else ' '
                grid[r, c] = (layer, ch)
    return {k: v for k, v in grid.items() if v[1] != ' '}

def draw(cells, tones):
    out = ''
    for layer, tone in enumerate(tones):
        rows = ''
        for r in range(ROWS):
            row = [(c, cells[r, c][1]) for c in range(COLS) if cells.get((r, c), (9,))[0] == layer]
            if row:
                xs = ' '.join(f'{c * CW + CW / 2:g}' for c, _ in row)
                rows += f'<text y="{(r + 1) * RH:g}" x="{xs}">{"".join(ch for _, ch in row)}</text>'
        if rows:
            out += f'<g fill="{tone}">{rows}</g>'
    return out

frames = [frame(t) for t in range(FRAMES)]
still = {k: v for k, v in frames[0].items() if all(f.get(k) == v for f in frames)}
moving = [{k: v for k, v in f.items() if k not in still} for f in frames]

w, h, beat = COLS * CW, ROWS * RH + 6, SECONDS / FRAMES
css = (f'.f{{visibility:hidden;animation:f {SECONDS}s step-end infinite}}'
       f'@keyframes f{{0%{{visibility:visible}}{100 / FRAMES:.4f}%,100%{{visibility:hidden}}}}'
       '@media(prefers-reduced-motion:reduce){.f{animation:none}.f0{visibility:visible}}')
for theme, tones in THEMES.items():
    loop = ''.join(f'<g class="f f{t}" style="animation-delay:{(t - FRAMES) * beat:.3f}s">{draw(m, tones)}</g>'
                   for t, m in enumerate(moving))
    (pathlib.Path(__file__).parent / f'hills-{theme}.svg').write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" width="{w:g}" height="{h:g}" role="img">'
        f'<title>Misty hills, drawn in text characters</title><style>{css}</style>'
        f'<g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="{SIZE}" text-anchor="middle">'
        f'{draw(still, tones)}{loop}</g></svg>\n', encoding='utf-8', newline='\n')

change = [sum(frames[t].get(k) != frames[t - 1].get(k) for k in set(frames[t]) | set(frames[t - 1])) for t in range(FRAMES)]
print(f'{len(still)} still cells, {len(moving[0])} moving; cells changing per frame {min(change)}-{max(change)}, at the seam {change[0]}')
