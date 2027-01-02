/* Homepage hero: the three devices turn in real 3D. Each one is a sheet of
   pre-rendered angles (hero-*-turn.avif from .github/scripts/3d/render.py),
   drawn to a small canvas, so there is no WebGL cost on the first screen.
   They follow the pointer, and sway slowly by themselves. Loaded by site.js
   after the page has loaded; until then the still pictures are shown. */
const FRAMES = 28, COLS = 7;             // must match N, COLS in render.py

export default async function start(art, v) {
    const devs = (await Promise.all([...art.querySelectorAll('[data-turn]')].map(async (img, i) => {
        const strip = new Image(); strip.src = img.dataset.turn + v;
        try { await strip.decode(); } catch (e) { return null; }      // this one stays a still
        const c = document.createElement('canvas'); c.width = strip.naturalWidth / COLS; c.height = strip.naturalHeight / (FRAMES / COLS);
        return { img, strip, c, g: c.getContext('2d'), at: (FRAMES - 1) / 2, shown: -1, i };
    }))).filter(Boolean);
    let px = 0, on = true, raf = 0, last = 0;
    const draw = d => { const f = Math.max(0, Math.min(FRAMES - 1, Math.round(d.at))); if (f === d.shown) return; d.shown = f; d.g.clearRect(0, 0, d.c.width, d.c.height); d.g.drawImage(d.strip, f % COLS * d.c.width, Math.floor(f / COLS) * d.c.height, d.c.width, d.c.height, 0, 0, d.c.width, d.c.height); };
    devs.forEach(d => { draw(d); d.img.replaceWith(d.c); });

    const frame = now => {
        raf = 0; if (!on) return;
        const k = 1 - Math.exp(-Math.min(now - last, 100) / 260); last = now;
        devs.forEach(d => { const t = Math.max(-1, Math.min(1, px * .75 + Math.sin(now / 2600 + d.i * 2.1) * .32)); d.at += ((t + 1) / 2 * (FRAMES - 1) - d.at) * k; draw(d); });
        raf = requestAnimationFrame(frame);
    };
    const go = () => { if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const hero = art.closest('section');
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
        hero.addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; }, { passive: true });
        hero.addEventListener('pointerleave', () => { px = 0; });
    } else addEventListener('scroll', () => { px = Math.sin(scrollY / innerHeight * 4); }, { passive: true });
    new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }).observe(art);
    go();
}
