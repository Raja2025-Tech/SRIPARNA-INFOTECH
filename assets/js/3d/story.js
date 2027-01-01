/* "From First Call to Fixed": a laptop that opens, comes apart, gets a new
   battery and closes up again as the visitor scrolls. site.js loads this
   (and three.js) only when the section is close to the screen. Drawing stops
   whenever the section is off screen, and slows itself down on weak phones. */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => a + (b - a) * t;

/* part, label text, side of the laptop, edge point in the part's own space,
   and a nudge in pixels so neighbours do not overlap */
const TAGS = [['lid', 'Screen', 1, 1.5, 0], ['deck', 'Keyboard', -1, 1.6, .04, -20], ['ram', 'RAM', -1, .4, .02, 16], ['ssd', 'SSD', 1, .45, .02, -24], ['board', 'Motherboard', 1, 1.39, .03, 18], ['battery', 'Battery', -1, 1.33, .05]];

export default async function start(sec, T, kit) {
    const stage = sec.querySelector('.story-stage'), steps = [...sec.querySelectorAll('.story-step')];
    const canvas = document.createElement('canvas'); canvas.className = 'story-canvas';
    const phone = matchMedia('(pointer:coarse)').matches;
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
    const logo = new Image(); logo.src = '/assets/img/logo-compact.webp';
    try { await logo.decode(); } catch (e) { /* the screen still works without it */ }

    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 60);
    kit.light(T, scene, r);
    const { root, parts: P } = kit.makeLaptop(T, { logo: logo.naturalWidth ? logo : null });
    const rig = new T.Group(); rig.add(root); scene.add(rig);

    /* soft floor glow */
    const gl = kit.canvasTex(T, 256, 256, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(61,123,255,.75)'); q.addColorStop(.5, 'rgba(124,77,255,.22)'); q.addColorStop(1, 'rgba(124,77,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
    const floor = new T.Mesh(new T.PlaneGeometry(7, 5.4), new T.MeshBasicMaterial({ map: gl, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); floor.rotation.x = -Math.PI / 2; rig.add(floor);

    /* faulty battery = amber ring of light, new one = green */
    const bat = []; P.battery.traverse(m => { if (m.isMesh && m.material.emissive) { m.material = m.material.clone(); bat.push(m.material); } });
    const amber = new T.Color(0xff7a1a), green = new T.Color(0x00d873);

    const tags = TAGS.map(t => { const s = document.createElement('span'); s.className = 'story-tag' + (t[2] < 0 ? ' l' : ''); s.textContent = t[1]; stage.appendChild(s); return { el: s, part: P[t[0]], side: t[2], v: new T.Vector3(), x: t[3], y: t[4], dy: t[5] || 0, name: t[0] }; });
    stage.appendChild(canvas);

    let W = 1, H = 1, dpr = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2);
    const size = () => { W = stage.clientWidth || 1; H = stage.clientHeight || 1; r.setPixelRatio(dpr); r.setSize(W, H, false); cam.aspect = W / H; dirty = true; };
    let dirty = true, target = 0, p = 0, drag = 0, dragV = 0, held = false, px = 0, on = false, raf = 0, last = 0, slow = 0, frames = 0, lazy = false, active = -1;

    const read = () => { const b = sec.getBoundingClientRect(), run = b.height - innerHeight; target = run > 0 ? clamp(-b.top / run) : 0; dirty = true; if (lazy && on && !raf) raf = requestAnimationFrame(frame); };

    const pose = (t, now) => {
        const open = mix(8, 106, ss(0, .13, t)), up = ss(.24, .42, t) * (1 - ss(.78, .9, t)), swap = ss(.68, .8, t), fixed = ss(.89, .95, t);
        const warn = ss(.46, .54, t) * (1 - ss(.68, .73, t)), fresh = ss(.745, .78, t) * (1 - ss(.9, .97, t));
        const out = Math.sin(clamp(swap) * Math.PI);                 // battery slides out, a new one slides back
        P.pose({ open: open - 10 * up, lid: [0, 1.55 * up, -.4 * up], deck: [0, .98 * up, 0], ram: [-.25 * up, .62 * up, 0], ssd: [.18 * up, .62 * up, 0], board: [0, .32 * up, 0], battery: [-.5 * out, .16 * up - .1 * out, .34 * up + 1.7 * out], bottom: [0, -.35 * up, 0], lift: up });
        P.setScreen(fixed);
        P.glow.material.color.setHex(0x2f7bff).multiplyScalar(mix(.25, 1, fixed));
        P.rotor.rotation.y = now * .004 * (.3 + up);
        bat.forEach(m => { const pulse = .5 + .5 * Math.sin(now * .005); if (warn > .01) { m.emissive.copy(amber); m.emissiveIntensity = warn * (.35 + .55 * pulse); } else { m.emissive.copy(green); m.emissiveIntensity = fresh * .5; } });

        const tan = Math.tan(Math.PI / 12), needH = mix(mix(2.3, 3.0, ss(0, .13, t)), 5.3, up), needW = mix(4.1, W < 560 ? 4.3 : 4.6, up);
        const d = Math.max(needH / (2 * tan), needW / (2 * tan * cam.aspect)) + .9;
        const el = mix(mix(.5, .28, ss(.02, .16, t)), .4, up), ty = mix(.62, 1.3, up) * mix(.35, 1, ss(0, .13, t));
        cam.position.set(0, ty + Math.sin(el) * d, Math.cos(el) * d); cam.lookAt(0, ty, 0); cam.updateProjectionMatrix();
        rig.rotation.y = mix(-.95, -.42, ss(0, .2, t)) + .95 * ss(.26, .74, t) - .36 * ss(.8, .96, t) + Math.sin(now * .0006) * .035 + drag + px * .12;
        rig.position.y = Math.sin(now * .0011) * .025; floor.position.y = -.36 * up - .06; floor.material.opacity = mix(.5, 1, fixed);

        const show = ss(.36, .44, t) * (1 - ss(.74, .8, t)); rig.updateMatrixWorld();
        tags.forEach(k => {
            k.v.set(k.name === 'lid' ? 1.45 * k.side : k.x * k.side, k.name === 'lid' ? 1.0 : k.y, 0); k.part.localToWorld(k.v); k.v.project(cam);
            const x = clamp((k.v.x * .5 + .5) * W, k.side < 0 ? k.el.offsetWidth + 6 : 6, k.side < 0 ? W - 6 : W - k.el.offsetWidth - 6), y = (-k.v.y * .5 + .5) * H + k.dy;
            k.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${k.side < 0 ? '-100%' : '0'},-50%)`;
            k.el.style.opacity = k.name === 'battery' && t > .68 ? 0 : show.toFixed(2);
            if (k.name === 'battery') k.el.classList.toggle('hot', warn > .5);
        });
        const s = t < .22 ? 0 : t < .47 ? 1 : t < .7 ? 2 : 3;
        if (s !== active) { active = s; steps.forEach((e, i) => { e.classList.toggle('on', i === s); e.classList.toggle('done', i < s); }); if (s > 1) sec.classList.add('dragged'); }
        sec.style.setProperty('--p', t.toFixed(4));
    };

    function frame(now) {
        raf = 0; if (!on) return;
        const dt = Math.min(now - last, 100); last = now;
        const k = 1 - Math.exp(-dt / 130); p += (target - p) * k; if (Math.abs(target - p) < .0004) p = target;
        if (!held) { drag += dragV; dragV *= .94; drag *= Math.exp(-dt / 1600); }
        pose(p, now); r.render(scene, cam);
        /* weak phone: first fewer pixels, then draw only while something moves */
        if (++frames > 6 && !lazy) { slow = slow * .9 + dt * .1; if (frames > 40 && slow > 30) { frames = 0; slow = 0; if (dpr > 1) { dpr = Math.max(1, dpr - .5); size(); } else lazy = true; } }
        if (!lazy || p !== target || held || Math.abs(dragV) > .0005) raf = requestAnimationFrame(frame);
    }
    const go = () => { if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

    size(); read(); p = target; pose(p, 0);
    if (r.compileAsync) { try { await Promise.race([r.compileAsync(scene, cam), new Promise(ok => setTimeout(ok, 2500))]); } catch (e) { /* compiled on first draw instead */ } }
    r.render(scene, cam); sec.classList.add('is-3d');

    addEventListener('scroll', read, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(() => { size(); read(); if (!raf) { pose(p, last); r.render(scene, cam); } }).observe(stage); else addEventListener('resize', () => { size(); read(); });
    new IntersectionObserver(([e]) => { on = e.isIntersecting && !document.hidden; if (on) { read(); go(); } }).observe(sec);
    document.addEventListener('visibilitychange', () => { const b = sec.getBoundingClientRect(); on = !document.hidden && b.bottom > 0 && b.top < innerHeight; go(); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on = false; sec.classList.remove('is-3d'); });

    /* drag sideways to turn it; up/down still scrolls the page */
    let x0 = 0;
    stage.addEventListener('pointerdown', e => { held = true; x0 = e.clientX; dragV = 0; sec.classList.add('dragged'); if (e.pointerType === 'mouse') stage.setPointerCapture(e.pointerId); go(); });
    stage.addEventListener('pointermove', e => { if (held) { dragV = (e.clientX - x0) * .007; drag += dragV; x0 = e.clientX; } else if (e.pointerType === 'mouse') px = (e.offsetX / W - .5) * 2; });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => stage.addEventListener(n, () => { held = false; }));
    stage.addEventListener('pointerleave', () => { px = 0; });

    /* clicking a step jumps to it */
    steps.forEach((e, i) => e.addEventListener('click', () => { const b = sec.getBoundingClientRect(); scrollTo({ top: scrollY + b.top + (b.height - innerHeight) * [.14, .42, .6, .98][i], behavior: 'smooth' }); }));
}
