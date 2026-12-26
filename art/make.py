"""Draws the pictures on the profile page.

pip install fonttools
python art/make.py path/to/archivo.ttf     (Archivo, variable, SIL Open Font License)

Text becomes outlines, because GitHub shows SVGs without loading any fonts.
Everything stands still for people who ask their device for less motion.
"""
import math, pathlib, random, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

OUT = pathlib.Path(__file__).parent
NIGHT, NIGHT2, LINE = '#161b33', '#232a4d', '#343c66'
AMBER, HOT = '#f5b544', '#ffe7b0'
RED, GREEN, BLUE, WHITE = '#cf2734', '#0d5440', '#2443c4', '#ffffff'

axes = {a.axisTag: a for a in TTFont(sys.argv[1])['fvar'].axes}
def cut(weight, width):
    want = {'wght': weight, 'wdth': width}
    at = {t: max(a.minValue, min(a.maxValue, want.get(t, a.defaultValue))) for t, a in axes.items()}
    return instantiateVariableFont(TTFont(sys.argv[1]), at)
WIDE, BODY = cut(850, 125), cut(560, 104)

def text(font, s, x, y, size, fill, track=0.0):
    """One line of text as a path. Returns (svg, width)."""
    glyphs, cmap, adv = font.getGlyphSet(), font.getBestCmap(), font['hmtx']
    k = size / font['head'].unitsPerEm
    pen, cx = SVGPathPen(glyphs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')), x
    for ch in s:
        g = cmap[ord(ch)]
        glyphs[g].draw(TransformPen(pen, (k, 0, 0, -k, cx, y)))
        cx += adv[g][0] * k + track * size
    return f'<path fill="{fill}" d="{pen.getCommands()}"/>', cx - x

def lines(font, rows, x, y, size, lead, fill):
    return ''.join(text(font, r, x, y + i * lead, size, fill)[0] for i, r in enumerate(rows))

def save(name, w, h, bg, title, css, body, side=''):
    # Half-width tiles carry their own gap, so a pair fills the row exactly at any size
    vx, vw = {'': (0, w), 'left': (0, w + 10), 'right': (-10, w + 10)}[side]
    (OUT / name).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx} 0 {vw} {h}" width="{vw}" height="{h}" role="img">'
        f'<title>{title}</title><style>{css}@media(prefers-reduced-motion:reduce){{*{{animation:none!important}}}}</style>'
        f'<clipPath id="c"><rect width="{w}" height="{h}" rx="22"/></clipPath>'
        f'<g clip-path="url(#c)"><rect width="{w}" height="{h}" fill="{bg}"/>{body}</g></svg>\n', encoding='utf-8', newline='\n')

# 1. The night city: a light per server, switching on from left to right
def city():
    rnd, out = random.Random(20210802), []
    horizon, bottom = 262, 500
    for r in range(13):
        d = (r + .35) / 13
        y = horizon + (bottom - horizon) * d ** 1.55
        gap, size = 13 + 30 * d, 3.2 + 10.5 * d
        n = int(1200 / gap / 2) + 2
        for c in range(-n, n + 1):
            if (c + 400) % 7 == 0 or r in (4, 9):      # streets
                continue
            x = 600 + c * gap
            if not -20 < x < 1220: continue
            roll = rnd.random()
            tone = HOT if roll < .07 else '#a7742a' if roll < .3 else '#2b3258' if roll < .42 else AMBER
            tall = size * (1 + (rnd.random() ** 4) * 3.4)
            wait = .15 + x / 1200 * 1.5 + rnd.random() * .35
            busy = tone != '#2b3258' and rnd.random() < .16
            cls = 'l b' if busy else 'l'
            more = f',{2.5 + rnd.random() * 6:.1f}s' if busy else ''
            out.append(f'<rect class="{cls}" x="{x - size / 2:.1f}" y="{y - tall:.1f}" width="{size:.1f}" height="{tall:.1f}" rx="{size * .2:.1f}" fill="{tone}" style="animation-delay:{wait:.2f}s{more}"/>')
    return ''.join(out)
name, w = text(WIDE, 'Alok Xavier', 0, 0, 100, WHITE, -.02)
size = 100 * 1088 / w
save('hero.svg', 1200, 500, NIGHT, 'Alok Xavier, site reliability engineer in Kochi, Kerala',
     '.l{animation:on .5s both}.b{animation:on .5s both,busy 4.5s ease-in-out infinite}'
     '@keyframes on{from{opacity:.12}}@keyframes busy{0%,70%,100%{opacity:1}82%{opacity:.25}}',
     city() + text(WIDE, 'Alok Xavier', 54, 178, size, WHITE, -.02)[0]
     + text(BODY, 'Site reliability engineer in Kochi, Kerala', 60, 238, 38, HOT)[0])

# 2. Buff: a loaded bar being lifted
def bar():
    plates = [(RED, 176, 30), (BLUE, 176, 30), (GREEN, 132, 24), (WHITE, 96, 20)]
    out = f'<rect x="-262" y="-7" width="524" height="14" rx="7" fill="{NIGHT}"/>'
    for side in (-1, 1):
        x = 96
        out += f'<rect x="{side * x - 7}" y="-20" width="14" height="40" rx="4" fill="{NIGHT}"/>'
        x += 12
        for colour, h, t in plates:
            left = x if side > 0 else -x - t
            out += f'<rect x="{left}" y="{-h / 2}" width="{t}" height="{h}" rx="7" fill="{colour}"/>'
            x += t + 4
    return out
save('buff.svg', 1200, 400, AMBER, 'Buff, a workout and skincare tracker for Android',
     '.bar{animation:lift 3.6s cubic-bezier(.45,0,.3,1) infinite}'
     '@keyframes lift{0%,12%{transform:translateY(74px)}45%,62%{transform:translateY(-62px)}100%{transform:translateY(74px)}}',
     text(WIDE, 'Buff', 54, 158, 138, NIGHT, -.02)[0]
     + lines(BODY, ['A free workout and skincare', 'tracker for Android, with every', 'exercise in moving 3D'], 60, 222, 37, 48, NIGHT)
     + f'<g transform="translate(900 200)"><g class="bar">{bar()}</g></g>')

# 3. GitOps: a commit travels down the line and the pods come up
def pods():
    out = f'<path d="M60 128H250" stroke="{WHITE}" stroke-width="6" stroke-linecap="round" opacity=".45"/>'
    out += ''.join(f'<circle cx="{x}" cy="128" r="13" fill="{WHITE}"/>' for x in (60, 155))
    out += f'<circle class="go" cx="60" cy="128" r="19" fill="{AMBER}"/>'
    for i in range(12):
        c, r = i % 4, i // 4
        out += (f'<rect x="{292 + c * 66}" y="{36 + r * 66}" width="52" height="52" rx="11" fill="{WHITE}" opacity=".16"/>'
                f'<rect class="pod" x="{292 + c * 66}" y="{36 + r * 66}" width="52" height="52" rx="11" fill="{AMBER if (i * 5) % 7 else WHITE}" style="animation-delay:{(c + r) * .13:.2f}s"/>')
    return out
save('eks.svg', 590, 440, GREEN, 'GitOps on AWS EKS',
     '.go{animation:go 6s cubic-bezier(.5,0,.3,1) infinite}.pod{transform-box:fill-box;transform-origin:center;animation:pod 6s infinite both}'
     '@keyframes go{0%,6%{transform:none;opacity:1}26%{transform:translateX(200px);opacity:1}30%,94%{transform:translateX(200px);opacity:0}95%{transform:none;opacity:0}100%{transform:none;opacity:1}}'
     '@keyframes pod{0%,26%{transform:scale(0)}33%,86%{transform:scale(1)}93%,100%{transform:scale(0)}}',
     pods() + text(WIDE, 'GitOps on EKS', 36, 312, 56, WHITE, -.015)[0]
     + lines(BODY, ['Push to Git and the cluster follows,', 'with Terraform and Argo CD'], 38, 362, 31, 40, WHITE), 'left')

# 4. Hackathon builds: a radar that finds things early
def radar():
    cx, cy = 440, 140
    out = ''.join(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{WHITE}" stroke-width="3" opacity=".35"/>' for r in (44, 84, 124))
    a = math.radians(50)
    out += (f'<g class="sweep" style="transform-origin:{cx}px {cy}px"><path d="M{cx} {cy}L{cx + 124 * math.cos(-a):.1f} {cy + 124 * math.sin(-a):.1f}A124 124 0 0 1 {cx + 124} {cy}Z" fill="{WHITE}" opacity=".22"/>'
            f'<path d="M{cx} {cy}H{cx + 124}" stroke="{WHITE}" stroke-width="5" stroke-linecap="round"/></g>')
    for deg, r, colour in ((35, 64, AMBER), (118, 100, AMBER), (200, 66, WHITE), (262, 104, AMBER), (318, 58, WHITE)):
        x, y = cx + r * math.cos(math.radians(deg)), cy + r * math.sin(math.radians(deg))
        out += f'<circle class="dot" cx="{x:.1f}" cy="{y:.1f}" r="10" fill="{colour}" style="animation-delay:{deg / 360 * 5 - 5:.2f}s"/>'
    return out
save('hackathon.svg', 590, 440, BLUE, 'Hackathon builds',
     '.sweep{animation:turn 5s linear infinite}.dot{animation:seen 5s linear infinite}'
     '@keyframes turn{to{transform:rotate(360deg)}}@keyframes seen{0%{opacity:1}75%,99%{opacity:.25}100%{opacity:1}}',
     radar() + text(WIDE, 'Hackathon builds', 36, 312, 48, WHITE, -.015)[0]
     + lines(BODY, ['Two AI systems that spot trouble', 'early. Both reached the finals'], 38, 362, 31, 40, WHITE), 'right')

# 5. Off the clock: an F1 car goes past
def car():
    wheel = lambda x: f'<circle cx="{x}" cy="0" r="31" fill="{NIGHT}"/><circle cx="{x}" cy="0" r="19" fill="none" stroke="{AMBER}" stroke-width="5"/><circle cx="{x}" cy="0" r="6" fill="{WHITE}"/>'
    return (f'<path d="M-20 -78H34V-66H22L30 -30H8L-2 -66H-20Z" fill="{NIGHT}"/>'                       # rear wing
            f'<path d="M14 6L22 -30C70 -38 96 -66 134 -70L158 -46L196 -44C250 -38 310 -18 366 4L362 14H20Z" fill="{WHITE}"/>'
            f'<path d="M60 14L84 -14H214L240 14Z" fill="{BLUE}"/>'
            f'<path d="M150 -46C158 -66 186 -66 192 -44Z" fill="{AMBER}"/>'                           # helmet
            f'<path d="M142 -48C168 -78 200 -70 222 -40" fill="none" stroke="{NIGHT}" stroke-width="7" stroke-linecap="round"/>'  # halo
            f'<path d="M330 14H396V24H330Z" fill="{NIGHT}"/>' + wheel(46) + wheel(292))
streaks = ''.join(f'<rect class="s" x="1200" y="{y}" width="{w}" height="6" rx="3" fill="{WHITE}" opacity=".3" style="animation-delay:{d}s"/>'
                  for y, w, d in ((52, 190, 0), (96, 120, -.7), (150, 240, -.35), (196, 150, -1.1), (28, 90, -1.4)))
save('off-the-clock.svg', 1200, 290, RED, 'Off the clock: Formula 1, lifting, and riding in the monsoon rain',
     '.car{animation:race 7s cubic-bezier(.3,.7,.5,1) infinite}.s{animation:wind 1.7s linear infinite}'
     '@keyframes race{0%{transform:translateX(-1300px)}28%{transform:none}72%{transform:translateX(26px)}90%,100%{transform:translateX(900px)}}'
     '@keyframes wind{to{transform:translateX(-1500px)}}',
     f'<rect y="246" width="1200" height="44" fill="{NIGHT}"/><clipPath id="r"><rect x="650" width="550" height="290"/></clipPath><g clip-path="url(#r)">{streaks}</g>'
     + text(WIDE, 'Off the clock', 54, 112, 74, WHITE, -.02)[0]
     + lines(BODY, ['Formula 1, lifting, and riding', 'in the monsoon rain'], 58, 164, 35, 44, WHITE)
     + f'<g transform="translate(730 217)"><g class="car">{car()}</g></g>')

# 6. Buttons
for name, label, bg, fg in (('portfolio.svg', 'See my portfolio', NIGHT, HOT), ('linkedin.svg', 'Find me on LinkedIn', BLUE, WHITE)):
    w = text(WIDE, label, 0, 0, 40, fg)[1]
    save(name, 590, 110, bg, label, '', text(WIDE, label, (590 - w) / 2, 69, 40, fg)[0], 'left' if name == 'portfolio.svg' else 'right')
