/* Models for the still pictures in assets/img/3d/ (rendered once by
   render.py; this file is never sent to visitors). */
import { plate, canvasTex } from '/assets/js/3d/laptop.js';
const F = "'Plus Jakarta Sans', system-ui, sans-serif";
export function device(T, name) {
    const std = (c, r, m, x) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: r, metalness: m, clearcoat: 0.35, clearcoatRoughness: 0.3 }, x));
    const g = new T.Group(), add = (geo, mat, x, y, z, p) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); (p || g).add(m); return m; };
    const rb = (w, h, d, r) => new T.RoundedBoxGeometry(w, h, d, 6, r);
    const white = std(0xf4f7fd, 0.32, 0.05), black = std(0x0b0f18, 0.25, 0.3), steel = std(0xaab5c9, 0.25, 0.95), glow = c => new T.MeshBasicMaterial({ color: c, toneMapped: false });
    if (name === 'cctv') {
        const c = new T.Group(); g.add(c); c.rotation.set(0.1, -0.15, -0.06);
        const body = add(new T.CylinderGeometry(0.52, 0.52, 2.1, 64), white, 0, 0, 0, c); body.rotation.z = Math.PI / 2;
        [-0.72, 0.62].forEach(x => { const t = add(new T.TorusGeometry(0.523, 0.016, 12, 64), std(0x0a5cff, 0.3, 0.4), x, 0, 0, c); t.rotation.y = Math.PI / 2; });
        const cap = add(new T.SphereGeometry(0.52, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), white, 1.05, 0, 0, c); cap.rotation.z = -Math.PI / 2; cap.scale.set(1, 0.4, 1);
        const hs = new T.Shape(); hs.absarc(0, 0, 0.64, 0.12, Math.PI - 0.12); hs.absarc(0, 0, 0.58, Math.PI - 0.12, 0.12, true);
        const hood = add(new T.ExtrudeGeometry(hs, { depth: 2.5, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, curveSegments: 48 }), white, -1.55, 0.02, 0, c); hood.rotation.y = Math.PI / 2;
        const face = add(new T.CylinderGeometry(0.47, 0.47, 0.06, 64), black, -1.06, 0, 0, c); face.rotation.z = Math.PI / 2;
        const lens = add(new T.SphereGeometry(0.25, 48, 24), std(0x0a1c4a, 0.02, 0.4, { clearcoat: 1, clearcoatRoughness: 0 }), -1.05, 0, 0, c); lens.scale.x = 0.45;
        const lr = add(new T.TorusGeometry(0.27, 0.035, 16, 64), steel, -1.1, 0, 0, c); lr.rotation.y = Math.PI / 2;
        [0.2, 0.15, 0.1].forEach((q, i) => { const t = add(new T.TorusGeometry(q, 0.008, 10, 48), glow([0x1d4fd0, 0x6a4dff, 0x22c7ff][i]), -1.155 - i * 0.006, 0, 0, c); t.rotation.y = Math.PI / 2; }); const gl = add(new T.SphereGeometry(0.03, 16, 12), glow(0xffffff), -1.165, 0.09, 0.07, c); gl.scale.x = 0.3;
        add(new T.BoxGeometry(0.5, 0.07, 0.2), steel, 0.5, -0.5, 0, c); add(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(1.2, -0.12, 0), new T.Vector3(1.5, -0.3, 0), new T.Vector3(1.5, -0.7, 0.02), new T.Vector3(1.42, -0.98, 0.04)]), 40, 0.035, 12), black);
        for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, l = add(new T.SphereGeometry(0.032, 12, 12), glow(i % 7 === 0 ? 0xff3355 : 0x66ccff), -1.095, Math.sin(a) * 0.38, Math.cos(a) * 0.38, c); l.scale.x = 0.5; }
        add(new T.CylinderGeometry(0.09, 0.09, 0.7, 32), steel, 0.5, -0.8, 0); add(new T.SphereGeometry(0.16, 32, 16), steel, 0.5, -0.52, 0);
        const arm = add(new T.CylinderGeometry(0.09, 0.09, 0.95, 32), steel, 0.95, -1.13, 0); arm.rotation.z = Math.PI / 2; add(new T.SphereGeometry(0.1, 24, 16), steel, 0.5, -1.13, 0);
        const w = add(new T.CylinderGeometry(0.42, 0.42, 0.1, 48), white, 1.45, -1.13, 0); w.rotation.z = Math.PI / 2;
        g.position.set(-0.05, 0.3, 0); g.userData.view = [-0.95, 0.28, 6.1];
    }
    if (name === 'printer') {
        add(rb(2.5, 0.95, 1.8, 0.16), black, 0, 0, 0); add(rb(2.54, 0.34, 1.84, 0.14), white, 0, 0.5, 0); add(rb(2.0, 0.1, 1.2, 0.05), std(0x1a2233, 0.1, 0.4, { clearcoat: 1 }), -0.1, 0.68, -0.15);
        add(new T.BoxGeometry(1.8, 0.28, 0.1), std(0x03050a, 0.8, 0), 0, 0.05, 0.88);
        const paper = canvasTex(T, 600, 620, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#0066ff'); q.addColorStop(.5, '#00d4ff'); q.addColorStop(1, '#7c4dff'); c.fillStyle = q; c.fillRect(50, 330, w - 100, 120); c.fillStyle = '#c4cfe2'; for (let i = 0; i < 4; i++) c.fillRect(50, 480 + i * 32, (w - 100) * (i == 3 ? .55 : 1), 12); c.fillStyle = '#dbe3f0'; for (let i = 0; i < 7; i++) c.fillRect(50, 60 + i * 34, w - 100, 12); });
        const pp = add(new T.PlaneGeometry(1.5, 1.5), new T.MeshStandardMaterial({ map: paper, side: T.DoubleSide, roughness: 0.8 }), 0, -0.13, 1.35); pp.rotation.x = -Math.PI / 2 + 0.1;
        const back = add(new T.PlaneGeometry(1.5, 1.0), new T.MeshStandardMaterial({ color: 0xffffff, side: T.DoubleSide, roughness: 0.8 }), 0, 1.05, -0.72); back.rotation.x = -0.28;
        add(rb(1.9, 0.07, 1.0, 0.03), std(0x2a3346, 0.4, 0.2), 0, -0.24, 1.15);
        const s = add(new T.PlaneGeometry(0.5, 0.2), glow(0x2f8bff), 0.78, 0.51, 0.925); add(new T.CircleGeometry(0.05, 24), glow(0x00e676), 0.35, 0.51, 0.926);
        g.position.y = -0.25; g.userData.view = [0.62, 0.42, 6.6];
    }
    if (name === 'smartphone') {   // one phone for the hero
        const frame = std(0x2a3550, 0.16, 0.95), body = rb(1.24, 2.56, 0.17, 0.08); add(body, frame, 0, 0, 0);
        add(rb(0.03, 0.34, 0.06, 0.012), steel, 0.625, 0.45, 0); add(rb(0.03, 0.22, 0.06, 0.012), steel, -0.625, 0.62, 0); add(rb(0.03, 0.22, 0.06, 0.012), steel, -0.625, 0.33, 0);
        const t = canvasTex(T, 600, 1270, (c, w, h) => {
            c.clearRect(0, 0, w, h); c.beginPath(); c.roundRect(0, 0, w, h, 70); c.fillStyle = '#04060d'; c.fill(); c.beginPath(); c.roundRect(16, 16, w - 32, h - 32, 58); c.clip();
            const q = c.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#0b3fe0'); q.addColorStop(.5, '#2f7bff'); q.addColorStop(1, '#8a5cff'); c.fillStyle = q; c.fillRect(0, 0, w, h);
            [[.8, .18, .8, 'rgba(0,229,255,.75)'], [.1, .75, .7, 'rgba(255,120,210,.5)']].forEach(k => { const o = c.createRadialGradient(w * k[0], h * k[1], 0, w * k[0], h * k[1], w * k[2]); o.addColorStop(0, k[3]); o.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = o; c.fillRect(0, 0, w, h); });
            c.fillStyle = '#04060d'; c.beginPath(); c.roundRect(w / 2 - 78, 40, 156, 42, 21); c.fill();
            c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `800 168px ${F}`; c.fillText('10:08', w / 2, 350);
            c.fillStyle = 'rgba(255,255,255,.24)'; c.beginPath(); c.roundRect(52, 440, w - 104, 190, 44); c.fill();
            c.strokeStyle = '#fff'; c.lineWidth = 16; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(106, 540); c.lineTo(134, 568); c.lineTo(188, 506); c.stroke(); c.fillStyle = '#fff'; c.fillRect(240, 500, 250, 22); c.globalAlpha = .7; c.fillRect(240, 548, 170, 18); c.globalAlpha = 1;
            ['#fff', '#00e5ff', '#ffd166', '#5cf2a5', '#ff8ac6', '#fff', '#9fc4ff', '#ffb37a'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.roundRect(58 + (i % 4) * 126, 800 + (i >> 2) * 150, 106, 106, 30); c.fill(); });
            c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.roundRect(w / 2 - 90, h - 58, 180, 12, 6); c.fill();
        });
        add(new T.PlaneGeometry(1.18, 2.5), new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), 0, 0, 0.0865);
        const gm = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, roughness: 0.02, clearcoat: 1, depthWrite: false }); add(new T.PlaneGeometry(1.18, 2.5), gm, 0, 0, 0.0875);
        g.rotation.z = 0.14; g.userData.view = [-0.38, 0.08, 6.2];
    }
    if (name === 'phone') {
        const one = (x, z, ry, cols) => {
            const p = new T.Group(); p.position.set(x, 0, z); p.rotation.y = ry; g.add(p); add(rb(1.2, 2.45, 0.15, 0.07), steel, 0, 0, 0, p).material = std(0x1b2437, 0.2, 0.9);
            const t = canvasTex(T, 560, 1180, (c, w, h) => {
                c.clearRect(0, 0, w, h); c.beginPath(); c.roundRect(0, 0, w, h, 64); c.clip(); const q = c.createLinearGradient(0, 0, w, h); cols.forEach((k, i) => q.addColorStop(i / (cols.length - 1), k)); c.fillStyle = q; c.fillRect(0, 0, w, h);
                const o = c.createRadialGradient(w * .7, h * .3, 0, w * .7, h * .3, w); o.addColorStop(0, 'rgba(255,255,255,.55)'); o.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = o; c.fillRect(0, 0, w, h);
                c.fillStyle = '#05070d'; c.beginPath(); c.roundRect(w / 2 - 70, 24, 140, 36, 18); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `800 150px ${F}`; c.fillText('10:08', w / 2, 330);
                c.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 8; i++) { c.beginPath(); c.roundRect(50 + (i % 4) * 120, 760 + (i >> 2) * 130, 100, 100, 28); c.fill(); }
            });
            const sc = add(new T.PlaneGeometry(1.13, 2.38), new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), 0, 0, 0.0765, p);
        };
        one(0.42, -0.5, -0.3, ['#7c4dff', '#ff5fa2', '#ffb35c']); one(-0.42, 0.3, 0.22, ['#0047d6', '#1f8bff', '#00e5ff']);
        g.rotation.z = -0.07; g.userData.view = [0.1, 0.1, 6.2];
    }
    if (name === 'tower') {
        /* open case: you look through the glass at real parts */
        const frame = std(0x161c2a, 0.35, 0.6), pcb = std(0x0d1526, 0.55, 0.2), metal = std(0x39445c, 0.3, 0.85), slab = (w, h, d, x, y, z, m) => add(rb(w, h, d, Math.min(w, h, d) * 0.35), m || frame, x, y, z);
        slab(1.3, 0.09, 2.3, 0, 1.3, 0); slab(1.3, 0.09, 2.3, 0, -1.3, 0); slab(0.06, 2.6, 2.3, -0.62, 0, 0); slab(1.3, 2.6, 0.07, 0, 0, -1.12);
        [[-0.6, 1.1], [0.6, 1.1], [0.6, -1.1]].forEach(p => slab(0.08, 2.6, 0.08, p[0], 0, p[1])); [-0.45, 0.45].forEach(x => slab(0.2, 0.08, 1.9, x, -1.38, 0, black));
        slab(1.14, 0.42, 2.1, 0, -1.04, 0, std(0x0d121d, 0.5, 0.4));                                   // power supply cover
        add(new T.BoxGeometry(0.04, 1.75, 1.45), pcb, -0.54, 0.25, -0.3);                              // motherboard
        [[0.72, -0.62], [0.9, -0.3], [-0.38, -0.75], [-0.42, 0.15]].forEach(p => slab(0.12, 0.2, 0.34, -0.46, p[0], p[1], metal));
        slab(0.56, 0.3, 1.5, -0.2, -0.28, -0.26, std(0x1d2536, 0.28, 0.7)); slab(0.57, 0.05, 1.42, -0.195, -0.11, -0.26, metal); // graphics card
        add(new T.BoxGeometry(0.012, 0.045, 1.2), glow(0x35c8ff), 0.088, -0.3, -0.26);
        const pump = add(new T.CylinderGeometry(0.27, 0.29, 0.26, 48), black, -0.36, 0.48, -0.42); pump.rotation.z = Math.PI / 2;
        const pr = add(new T.TorusGeometry(0.235, 0.022, 16, 64), glow(0x35c8ff), -0.225, 0.48, -0.42); pr.rotation.y = Math.PI / 2;
        [0, 0.13].forEach((o, i) => add(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-0.3, 0.52 + o * 0.6, -0.2), new T.Vector3(-0.08, 0.72 + o, 0.1), new T.Vector3(-0.1, 1.0 + o * 0.4, 0.32 + o), new T.Vector3(-0.15, 1.2, 0.34 + o)]), 40, 0.035, 12), black));
        for (let i = 0; i < 4; i++) { slab(0.2, 0.72, 0.045, -0.42, 0.55, 0.06 + i * 0.085, metal); add(new T.BoxGeometry(0.02, 0.7, 0.05), glow([0x35c8ff, 0x4f8dff, 0x7a6bff, 0xa05cff][i]), -0.31, 0.55, 0.06 + i * 0.085); }
        const fan = (x, y, z, r, c, turn) => { const q = new T.Group(); q.position.set(x, y, z); if (turn) q.rotation.y = Math.PI / 2; g.add(q); const col = new T.Color(c);
            add(new T.TorusGeometry(r, 0.03, 16, 72), glow(col), 0, 0, 0, q); add(new T.TorusGeometry(r + 0.05, 0.03, 12, 64), frame, 0, 0, -0.01, q);
            for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, sh = new T.Shape(); sh.moveTo(0.06, -0.03); sh.quadraticCurveTo(r * 0.6, -0.11, r * 0.93, -0.02); sh.lineTo(r * 0.9, 0.11); sh.quadraticCurveTo(r * 0.5, 0.04, 0.06, 0.05); const bl = add(new T.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }), new T.MeshPhysicalMaterial({ color: 0x8fa4cc, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.55, emissive: col, emissiveIntensity: 0.28 }), 0, 0, -0.02, q); bl.rotation.set(0, 0, a); }
            const h = add(new T.CylinderGeometry(0.085, 0.085, 0.05, 32), black, 0, 0, 0, q); h.rotation.x = Math.PI / 2; };
        [0.8, 0.02, -0.76].forEach((y, i) => fan(0, y, 1.06, 0.33, [0x35c8ff, 0x4f8dff, 0x8a63ff][i])); fan(0.12, 0.62, -1.06, 0.27, 0x4f8dff);
        const gm = new T.MeshPhysicalMaterial({ color: 0xbcd2ff, transparent: true, opacity: 0.09, roughness: 0.02, metalness: 0, clearcoat: 1, depthWrite: false });
        const gs = add(new T.PlaneGeometry(2.2, 2.55), gm, 0.645, 0, 0); gs.rotation.y = Math.PI / 2; add(new T.PlaneGeometry(1.2, 2.55), gm, 0, 0, 1.145);
        [[0x35c8ff, 0.2, 0.9, 0.5], [0x8a63ff, 0.25, -0.1, 0.6], [0x4f8dff, 0.3, 0.5, -0.6], [0xffffff, 0.5, 0.6, 0]].forEach(l => { const p = new T.PointLight(l[0], 2.2, 4); p.position.set(l[1], l[2], l[3]); g.add(p); });
        g.userData.view = [0.72, 0.2, 7.0];
    }
    if (name === 'software') {
        const pane = (x, y, z, w, h, draw) => { const t = canvasTex(T, 900, 900 * h / w, draw); const p = new T.Group(); p.position.set(x, y, z); g.add(p); add(rb(w + .08, h + .08, 0.1, 0.05), std(0xffffff, 0.2, 0.05), 0, 0, 0, p); add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 0, 0.056, p); return p; };
        const bar = (c, w, a) => { c.fillStyle = a; c.fillRect(0, 0, w, 84); ['#ff5f57', '#febc2e', '#28c840'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(46 + i * 44, 42, 14, 0, 7); c.fill(); }); };
        pane(0.35, 0.35, -0.55, 2.3, 1.6, (c, w, h) => { c.fillStyle = '#e9f0ff'; c.fillRect(0, 0, w, h); bar(c, w, '#cfdcf8'); ['#0066ff', '#00b8d4', '#7c4dff', '#00c853', '#ff8a3d', '#ff4d9d', '#3d7bff', '#ffc531'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.roundRect(70 + (i % 4) * 200, 150 + (i >> 2) * 210, 150, 150, 36); c.fill(); }); });
        pane(-0.3, -0.35, 0.35, 2.1, 1.3, (c, w, h) => { const q = c.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#0052e0'); q.addColorStop(1, '#7c4dff'); c.fillStyle = q; c.fillRect(0, 0, w, h); bar(c, w, 'rgba(255,255,255,.2)'); c.fillStyle = '#fff'; c.font = `800 74px ${F}`; c.fillText('Installing…', 80, 250); c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.roundRect(80, 320, w - 160, 44, 22); c.fill(); c.fillStyle = '#00e5ff'; c.beginPath(); c.roundRect(80, 320, (w - 160) * .74, 44, 22); c.fill(); });
        g.rotation.set(0.05, -0.42, 0); g.userData.view = [0, 0.16, 6.2];
    }
    if (name === 'web') {
        add(new T.SphereGeometry(0.95, 64, 48), std(0x0f5bff, 0.15, 0.25, { clearcoat: 1, clearcoatRoughness: 0.05 }), 0, 0, 0);
        for (let i = 0; i < 6; i++) { const t = add(new T.TorusGeometry(0.955, 0.012, 10, 96), glow(0x9fd8ff)); t.rotation.y = i * Math.PI / 6; } [-0.5, 0, 0.5].forEach(y => { const t = add(new T.TorusGeometry(Math.sqrt(0.912 - y * y), 0.012, 10, 96), glow(0x9fd8ff), 0, y, 0); t.rotation.x = Math.PI / 2; });
        const o = add(new T.TorusGeometry(1.45, 0.05, 20, 128), std(0x8a5cff, 0.2, 0.6)); o.rotation.set(1.25, 0.35, 0); const s = add(new T.SphereGeometry(0.17, 32, 24), std(0xffffff, 0.15, 0.1)); s.position.set(-1.28, 0.02, 0.72);
        g.rotation.z = 0.25; g.userData.view = [0.3, 0.25, 6.0];
    }
    return g;
}
