/* 3D laptop for the homepage repair story. Every part is its own group, so
   story.js can lift them apart. No model files: it is all built here from
   simple shapes. Units: the laptop is 3.2 wide (x) and 2.2 deep (z). */
export function plate(T, w, d, h, r, bevel) {
    const s = new T.Shape(), x = -w / 2, z = -d / 2;
    s.moveTo(x + r, z); s.lineTo(x + w - r, z); s.quadraticCurveTo(x + w, z, x + w, z + r);
    s.lineTo(x + w, z + d - r); s.quadraticCurveTo(x + w, z + d, x + w - r, z + d);
    s.lineTo(x + r, z + d); s.quadraticCurveTo(x, z + d, x, z + d - r);
    s.lineTo(x, z + r); s.quadraticCurveTo(x, z, x + r, z);
    const b = bevel === undefined ? 0.02 : bevel;
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(h - 2 * b, 0.001), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 10 });
    g.rotateX(Math.PI / 2); g.translate(0, h - b, 0);      // flat on y = 0, top at y = h
    return g;
}
export function canvasTex(T, w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.userData = { g, w, h };
    return t;
}
const FONT = "'Plus Jakarta Sans', system-ui, sans-serif";

/* What the laptop's screen shows: 0 = broken, 1 = fixed. */
export function drawScreen(g, w, h, k, logo, plain) {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#05070f'; g.fillRect(0, 0, w, h);
    if (k < 1) {
        g.globalAlpha = 1 - k;
        g.fillStyle = '#0b1020'; g.fillRect(0, 0, w, h);
        const cols = ['#ff3d71', '#00e5ff', '#7c4dff', '#ffd166'];
        for (let i = 0; i < 26; i++) { g.globalAlpha = (1 - k) * (0.25 + (i * 37 % 60) / 100); g.fillStyle = cols[i % 4]; g.fillRect((i * 211) % w, (i * 97) % h, 30 + (i * 53) % 260, 2 + (i * 7) % 9); }
        g.globalAlpha = (1 - k) * 0.9; g.fillStyle = '#ff3d71'; g.fillRect(w * 0.71, 0, 3, h); g.fillStyle = '#00e5ff'; g.fillRect(w * 0.735, 0, 1.5, h);
        g.globalAlpha = 1 - k; g.textAlign = 'center'; g.fillStyle = '#e8eeff'; g.font = `800 ${h * 0.11}px ${FONT}`; g.fillText('No display', w * 0.42, h * 0.5);
        g.fillStyle = '#8fa0c8'; g.font = `600 ${h * 0.048}px ${FONT}`; g.fillText('Won’t start. Screen flickers.', w * 0.42, h * 0.6);
    }
    if (k > 0) {
        g.globalAlpha = k;
        const a = g.createLinearGradient(0, 0, w, h); a.addColorStop(0, '#0047d6'); a.addColorStop(0.5, '#2f6bff'); a.addColorStop(1, '#7c4dff'); g.fillStyle = a; g.fillRect(0, 0, w, h);
        const r = g.createRadialGradient(w * 0.75, h * 0.2, 0, w * 0.75, h * 0.2, w * 0.6); r.addColorStop(0, 'rgba(0,229,255,.65)'); r.addColorStop(1, 'rgba(0,229,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255,255,255,.96)'; const bw = w * (plain ? 0.8 : 0.62), bh = h * (plain ? 0.34 : 0.27), bx = (w - bw) / 2, by = h * (plain ? 0.33 : 0.3);
        g.beginPath(); g.roundRect ? g.roundRect(bx, by, bw, bh, 26) : g.rect(bx, by, bw, bh); g.fill();
        if (logo) { const lw = bw * 0.84, lh = lw * 129 / 782; g.drawImage(logo, bx + (bw - lw) / 2, by + (bh - lh) / 2, lw, lh); }
        g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `700 ${h * 0.062}px ${FONT}`; if (!plain) g.fillText('Fixed, tested and ready', w / 2, h * 0.7);
    }
    g.globalAlpha = 1;
}

export function makeLaptop(T, opts) {
    const o = opts || {};
    const std = (c, r, m, x) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, x));
    const shell = std(0x8d99b0, 0.34, 0.85), dark = std(0x10151f, 0.55, 0.3), black = std(0x07090e, 0.4, 0.4);
    const root = new T.Group(), P = {};
    const part = n => { const g = new T.Group(); root.add(g); P[n] = g; return g; };
    const add = (g, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
    const W = 3.2, D = 2.2;

    /* bottom case */
    let g = part('bottom');
    add(g, plate(T, W, D, 0.07, 0.16, 0.025), shell);
    add(g, plate(T, W - 0.16, D - 0.16, 0.01, 0.1, 0), dark, 0, 0.072, 0);
    for (let i = 0; i < 2; i++) add(g, new T.BoxGeometry(2.4, 0.03, 0.06), black, 0, -0.012, i ? 0.92 : -0.92);
    [[-1.45, -0.95], [1.45, -0.95], [-1.45, 0.95], [1.45, 0.95]].forEach(p => add(g, new T.CylinderGeometry(0.05, 0.05, 0.05, 20), std(0xc9d2e3, 0.3, 1), p[0], 0.09, p[1]));

    /* battery */
    g = part('battery');
    const label = canvasTex(T, 512, 200, (c, w, h) => {
        c.fillStyle = '#12161f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2b3342'; c.lineWidth = 4; c.strokeRect(10, 10, w - 20, h - 20);
        c.fillStyle = '#e8eeff'; c.font = `800 46px ${FONT}`; c.fillText('Li-ion battery', 34, 84); c.fillStyle = '#7f8ba3'; c.font = `600 26px ${FONT}`; c.fillText('Rechargeable pack', 34, 128);
        c.fillStyle = '#00c853'; for (let i = 0; i < 4; i++) c.fillRect(34 + i * 34, 150, 26, 14);
    });
    for (let i = 0; i < 4; i++) add(g, plate(T, 0.63, 0.74, 0.07, 0.05, 0.015), std(0x171c27, 0.5, 0.25), -1.02 + i * 0.68, 0, 0);
    const lb = add(g, new T.PlaneGeometry(1.28, 0.5), new T.MeshStandardMaterial({ map: label, roughness: 0.6 }), -0.68, 0.073, 0); lb.rotation.x = -Math.PI / 2;
    add(g, new T.BoxGeometry(0.34, 0.03, 0.07), std(0xe9edf5, 0.5, 0), 0.2, 0.05, -0.4);
    g.userData.home = new T.Vector3(0, 0.085, 0.6);

    /* motherboard with processor, cooler and fan */
    g = part('board');
    const pcb = canvasTex(T, 1024, 400, (c, w, h) => {
        c.fillStyle = '#06324a'; c.fillRect(0, 0, w, h); c.lineWidth = 2.5;
        for (let i = 0; i < 70; i++) { const x = (i * 149) % w, y = (i * 83) % h, l = 40 + (i * 61) % 190; c.strokeStyle = i % 5 ? 'rgba(70,170,200,.55)' : 'rgba(255,196,84,.7)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.lineTo(x + l + 30, y + (i % 2 ? 30 : -30)); c.stroke(); c.fillStyle = '#e8b64c'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
    });
    add(g, plate(T, 2.78, 1.06, 0.03, 0.05, 0), std(0x0a4a66, 0.5, 0.2));
    const top = add(g, new T.PlaneGeometry(2.74, 1.02), new T.MeshStandardMaterial({ map: pcb, roughness: 0.45, metalness: 0.15 }), 0, 0.032, 0); top.rotation.x = -Math.PI / 2;
    const chip = std(0x0c0f16, 0.35, 0.3), pin = std(0xc8d0de, 0.3, 1);
    [[-0.98, 0.3, .2, .2], [-0.62, 0.36, .16, .12], [1.18, -0.32, .2, .26], [0.92, 0.36, .2, .12], [-1.18, -0.02, .14, .2], [1.2, 0.2, .14, .14]].forEach(a => { add(g, new T.BoxGeometry(a[2] + .03, 0.012, a[3] + .03), pin, a[0], 0.038, a[1]); add(g, new T.BoxGeometry(a[2], 0.035, a[3]), chip, a[0], 0.052, a[1]); });
    for (let i = 0; i < 9; i++) add(g, new T.CylinderGeometry(0.028, 0.028, 0.06, 14), std(i % 2 ? 0x2c3a58 : 0x8a93a6, 0.35, 0.8), -1.25 + i * 0.1, 0.06, 0.46);
    add(g, new T.BoxGeometry(0.44, 0.03, 0.44), std(0x0e5a3c, 0.5, 0.1), -0.2, 0.05, -0.2);
    const die = add(g, new T.BoxGeometry(0.24, 0.03, 0.24), std(0xdfe6f2, 0.12, 1), -0.2, 0.078, -0.2); P.die = die;
    const copper = std(0xe08a4a, 0.22, 1);
    [0, 0.085].forEach(dz => { const c = new T.CatmullRomCurve3([new T.Vector3(-0.36, 0.115, -0.24 + dz), new T.Vector3(0.1, 0.115, -0.26 + dz), new T.Vector3(0.4, 0.115, -0.4 + dz), new T.Vector3(1.0, 0.115, -0.44 + dz)]); add(g, new T.TubeGeometry(c, 40, 0.03, 12), copper); });
    const fan = new T.Group(); fan.position.set(0.68, 0.05, -0.08); g.add(fan);
    const fh = new T.Shape(); fh.absarc(0, 0, 0.35, 0, Math.PI * 2); const hole = new T.Path(); hole.absarc(0, 0, 0.3, 0, Math.PI * 2); fh.holes.push(hole);
    const fhg = new T.ExtrudeGeometry(fh, { depth: 0.09, bevelEnabled: false, curveSegments: 40 }); fhg.rotateX(-Math.PI / 2); add(fan, fhg, std(0x1a2130, 0.45, 0.6));
    const rotor = new T.Group(); rotor.position.y = 0.05; fan.add(rotor); P.rotor = rotor;
    add(rotor, new T.CylinderGeometry(0.1, 0.1, 0.07, 28), std(0x0a5cff, 0.35, 0.4));
    for (let i = 0; i < 22; i++) { const b = add(rotor, new T.BoxGeometry(0.17, 0.06, 0.012), dark); const a = i / 22 * Math.PI * 2; b.position.set(Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19); b.rotation.y = -a + 0.5; }
    g.userData.home = new T.Vector3(0, 0.085, -0.4);

    /* memory and SSD */
    const stick = (w, d, body, n) => { const s = new T.Group(); add(s, new T.BoxGeometry(w, 0.022, d), std(body, 0.5, 0.15)); for (let i = 0; i < n; i++) add(s, new T.BoxGeometry(w / n * 0.72, 0.03, d * 0.5), chip, -w / 2 + w / n * (i + 0.5), 0.02, -d * 0.06); add(s, new T.BoxGeometry(w * 0.94, 0.024, d * 0.1), std(0xf0c04a, 0.25, 1), 0, 0, d * 0.45); return s; };
    g = part('ram'); g.add(stick(0.78, 0.3, 0x0d7a4a, 4)); g.userData.home = new T.Vector3(-0.72, 0.115, -0.06);
    g = part('ssd'); g.add(stick(0.9, 0.24, 0x12305c, 3)); g.userData.home = new T.Vector3(0.05, 0.115, 0.02);

    /* keyboard deck */
    g = part('deck');
    add(g, plate(T, W, D, 0.075, 0.16, 0.022), shell);
    add(g, plate(T, 2.86, 1.06, 0.012, 0.05, 0), black, 0, 0.07, -0.28);
    const glow = add(g, new T.PlaneGeometry(2.8, 1.0), new T.MeshBasicMaterial({ color: 0x2f7bff }), 0, 0.0835, -0.28); glow.rotation.x = -Math.PI / 2; P.glow = glow;
    const kg = new T.RoundedBoxGeometry(1, 1, 1, 3, 0.12), keys = [];
    const rows = [[14, 1], [14, 1], [13, 1], [12, 1], [11, 1]];
    rows.forEach((r, i) => { const n = r[0], cw = 2.78 / n; for (let k = 0; k < n; k++) keys.push([-1.39 + cw * (k + 0.5), -0.7 + i * 0.172, cw - 0.022]); });
    [[-1.13, 0.5], [-0.66, 0.38], [0.06, 1.02], [0.79, 0.38], [1.2, 0.38]].forEach(k => keys.push([k[0], -0.7 + 5 * 0.172, k[1]]));
    const im = new T.InstancedMesh(kg, std(0x161b27, 0.55, 0.15), keys.length), d3 = new T.Object3D();
    keys.forEach((k, i) => { d3.position.set(k[0], 0.098, k[1]); d3.scale.set(k[2], 0.035, 0.148); d3.updateMatrix(); im.setMatrixAt(i, d3.matrix); }); g.add(im);
    add(g, plate(T, 1.0, 0.58, 0.006, 0.05, 0), std(0xa3aec4, 0.22, 0.7), 0, 0.074, 0.66);
    g.userData.home = new T.Vector3(0, 0.085, 0);

    /* screen lid, hinged at the back edge */
    g = part('lid');
    const hinge = new T.Group(); g.add(hinge); P.hinge = hinge;
    const lidBody = new T.Group(); lidBody.position.z = D / 2; hinge.add(lidBody);
    add(lidBody, plate(T, W, D, 0.06, 0.16, 0.022), shell);
    add(lidBody, plate(T, W - 0.06, D - 0.06, 0.006, 0.14, 0), black, 0, -0.005, 0);
    const tex = canvasTex(T, 1280, 820, (c, w, h) => drawScreen(c, w, h, 0, null)); P.screenTex = tex;
    const scr = add(lidBody, new T.PlaneGeometry(2.98, 1.93), new T.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, -0.0075, 0.02); scr.rotation.x = Math.PI / 2; P.screen = scr;
    const ring = add(lidBody, new T.TorusGeometry(0.2, 0.022, 14, 48), std(0xe7edf8, 0.15, 1), 0, 0.062, 0); ring.rotation.x = Math.PI / 2;
    [-1.0, 1.0].forEach(x => { const c = add(g, new T.CylinderGeometry(0.045, 0.045, 0.5, 20), dark, x, 0, 0); c.rotation.z = Math.PI / 2; });
    g.userData.home = new T.Vector3(0, 0.175, -D / 2 + 0.03);

    let shown = -1;
    P.setScreen = k => { k = Math.round(Math.max(0, Math.min(1, k)) * 24) / 24; if (k === shown) return; shown = k; drawScreen(tex.userData.g, tex.userData.w, tex.userData.h, k, o.logo, o.plain); tex.needsUpdate = true; };
    /* pose: how far each part has lifted (y), sideways shift (x/z) and the lid angle in degrees */
    P.pose = s => {
        ['bottom', 'battery', 'board', 'ram', 'ssd', 'deck', 'lid'].forEach(n => { const h = P[n].userData.home, q = s[n] || [0, 0, 0]; P[n].position.set((h ? h.x : 0) + q[0], (h ? h.y : 0) + q[1], (h ? h.z : 0) + q[2]); });
        const l = s.lift === undefined ? (s.board ? 1 : 0) : s.lift;
        P.bottom.position.y += 0.042 * (1 - Math.min(1, l * 4));       // closed: case and deck meet, a slim laptop
        P.board.scale.y = 0.35 + 0.65 * Math.min(1, l * 3);       // the cooler is taller than the gap in a closed laptop
        ['battery', 'board', 'ram', 'ssd'].forEach(n => { P[n].visible = l > 0.001; });
        hinge.rotation.x = -s.open * Math.PI / 180;
    };
    P.pose({ open: 108 });
    return { root, parts: P };
}
export function light(T, scene, renderer) {
    const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; pm.dispose();
    const k = new T.DirectionalLight(0xffffff, 2.2); k.position.set(3, 5, 4); scene.add(k);
    const r = new T.DirectionalLight(0x4d8dff, 2.4); r.position.set(-5, 2.5, -3); scene.add(r);
    const v = new T.DirectionalLight(0x9a6bff, 1.5); v.position.set(5, 1, -4); scene.add(v);
}
