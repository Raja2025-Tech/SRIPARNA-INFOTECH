#!/usr/bin/env python3
"""Render the 3D still pictures in assets/img/3d/ from the models in code.
Needs: pip install playwright pillow. Serve the repo root first, with this
folder reachable as /.render/ (e.g. copy it there), then:
    python3 .github/scripts/3d/render.py http://localhost:4000
Edit devices.js or assets/js/3d/laptop.js and run again to change a picture."""
import base64, io, os, sys
from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright
BASE = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '../../../assets/img/3d/')
EXPLODED = dict(open=100, fix=1, lid=[0, 1.5, -.5], deck=[0, .95, 0], ram=[-.15, .62, 0], ssd=[.1, .62, 0], board=[0, .3, 0], battery=[0, .25, .25], bottom=[0, -.35, 0], view=[-.55, .42, 12.4], y=-1.35, ty=0)
JOBS = [('laptop', 'laptop', 900, 720, dict(open=108, fix=1, view=[-.5, .33, 7.4], y=-.85)), ('laptop-parts', 'laptop', 1100, 1100, EXPLODED)] + [(n, n, 900, 800, None) for n in ('cctv', 'printer', 'phone', 'tower', 'software', 'web')]
# Hero devices: a turntable of N angles in one sheet, COLS wide
# (hero-*-turn.avif; where AVIF is missing the still stays) plus the
# middle angle as the still (hero-*.webp). hero3d.js in assets/js/3d/ plays them;
# N and COLS must match hero3d.js. Camera goes the other way, so frame 0 = turned left.
N, SPAN, COLS = 28, 0.4, 7
HERO = [('laptop', dict(open=106, fix=1, plain=1, view=[-.42, .3, 7.4], y=-.85)), ('cctv', {}), ('tower', {}), ('smartphone', {})]
os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(); pg.on('console', lambda m: print(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: print('ERR', e))
    pg.goto(BASE + '/.render/render.html'); pg.wait_for_function('window.ready', timeout=60000)
    for out, model, w, h, pose in JOBS:
        d = pg.evaluate('a => window.shot(...a)', [model, w * 2, h * 2, pose])
        im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGBA')
        im = im.crop(im.getbbox()); m = 560 if out != 'laptop-parts' else 900; im.thumbnail((m, m), Image.LANCZOS)
        im.save(OUT + out + '.webp', quality=84, method=6)
        if out != 'laptop-parts': s2 = im.copy(); s2.thumbnail((300, 300), Image.LANCZOS); s2.save(OUT + out + '-s.webp', quality=82, method=6)
        print(out, im.size, os.path.getsize(OUT + out + '.webp') // 1024, 'KB')
    for name, pose in HERO:
        fr = []
        for i in range(N):
            d = pg.evaluate('a => window.shot(...a)', [name, 1250, 1250, dict(pose, back=1.25, turn=(0.5 - i / (N - 1)) * 2 * SPAN)])
            fr.append(Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGBA'))
        bx = [f.getbbox() for f in fr]; assert min(x[0] for x in bx) > 0 and min(x[1] for x in bx) > 0, 'picture cut off, raise back='; box = (min(x[0] for x in bx) - 24, min(x[1] for x in bx) - 12, max(x[2] for x in bx) + 24, max(x[3] for x in bx) + 64)
        k = 300 / max(box[2] - box[0], box[3] - box[1]); w, h = round((box[2] - box[0]) * k), round((box[3] - box[1]) * k); strip = Image.new('RGBA', (w * COLS, h * (N // COLS)))
        for i, f in enumerate(fr):
            sh = Image.new('RGBA', f.size, (20, 32, 72, 0)); sh.putalpha(f.getchannel('A').filter(ImageFilter.GaussianBlur(20)).point(lambda v: v * 0.26)); base = Image.new('RGBA', f.size, (20, 32, 72, 0)); base.paste(sh, (0, 30)); base.alpha_composite(f)
            strip.paste(base.crop(box).resize((w, h), Image.LANCZOS), (i % COLS * w, i // COLS * h))
            if i == N // 2: still = base.crop(box).resize((w, h), Image.LANCZOS)
        strip.save(OUT + f'hero-{name}-turn.avif', quality=48, speed=3); still.save(OUT + f'hero-{name}.webp', quality=86, method=6)
        print('hero', name, w, h, os.path.getsize(OUT + f'hero-{name}-turn.avif') // 1024, 'KB')
    b.close()
