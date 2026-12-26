/* Person cut-out for Passport Photo Maker and Background Remover.
   auto(): MediaPipe Selfie Segmentation (Apache-2.0), run on the device.
   wall(): plain-background removal by flood fill from the edges, for
   photos taken against a wall, or when the model cannot run. Both return a
   canvas whose alpha is the person (255) and background (0). */
(function () {
    'use strict';
    let seg = null, pending = null;
    async function model() {
        if (seg) return seg;
        await window.SIT.loadScript('/assets/vendor/selfie/selfie_segmentation.js');
        const s = new window.SelfieSegmentation({ locateFile: f => '/assets/vendor/selfie/' + f });
        s.setOptions({ modelSelection: 0, selfieMode: false });
        s.onResults(r => { if (pending) { const p = pending; pending = null; p(r.segmentationMask); } });
        await s.initialize(); seg = s; return s;
    }
    const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    async function auto(src) {
        const s = await model();
        const W = src.width, H = src.height;
        const mask = await new Promise((res, rej) => { pending = res; s.send({ image: src }).catch(rej); setTimeout(() => rej(new Error('timeout')), 30000); });
        const m = document.createElement('canvas'); m.width = W; m.height = H;
        const mx = m.getContext('2d'); mx.imageSmoothingQuality = 'high';
        try { mx.filter = 'blur(' + Math.max(1, Math.round(Math.max(W, H) / 700)) + 'px)'; } catch (e) {}
        mx.drawImage(mask, 0, 0, W, H); mx.filter = 'none';
        const md = mx.getImageData(0, 0, W, H).data;
        const out = document.createElement('canvas'); out.width = W; out.height = H;
        const ox = out.getContext('2d'); ox.drawImage(src, 0, 0);
        const od = ox.getImageData(0, 0, W, H), a = od.data;
        for (let i = 0; i < a.length; i += 4) a[i + 3] = Math.round(255 * smooth(0.35, 0.75, md[i] / 255));
        ox.putImageData(od, 0, 0); return out;
    }
    /* Flood fill from the border over pixels close to the border colour. */
    function wall(src, tol) {
        tol = tol == null ? 38 : tol;
        const W = src.width, H = src.height, out = document.createElement('canvas'); out.width = W; out.height = H;
        const x = out.getContext('2d'); x.drawImage(src, 0, 0);
        const d = x.getImageData(0, 0, W, H), a = d.data, seen = new Uint8Array(W * H), stack = [];
        const col = i => [a[i * 4], a[i * 4 + 1], a[i * 4 + 2]];
        const near = (p, q, t) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < t * 3;
        // seed from top and side edges (the bottom usually holds the body)
        for (let i = 0; i < W; i++) stack.push(i);
        for (let j = 0; j < H * 0.85; j++) { stack.push(j * W); stack.push(j * W + W - 1); }
        while (stack.length) {
            const p = stack.pop(); if (seen[p]) continue; seen[p] = 1;
            const c = col(p); a[p * 4 + 3] = 0;
            const px = p % W, py = (p / W) | 0;
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
                const n = ny * W + nx; if (!seen[n] && near(col(n), c, tol / 3) && near(col(n), col(py * W + (px < W / 2 ? 0 : W - 1)), tol)) stack.push(n);
            });
        }
        // soften the edge by one pixel
        const al = new Uint8ClampedArray(W * H); for (let i = 0; i < W * H; i++) al[i] = a[i * 4 + 3];
        for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) { const i = y * W + xx; if (al[i] && (!al[i - 1] || !al[i + 1] || !al[i - W] || !al[i + W])) a[i * 4 + 3] = 140; }
        x.putImageData(d, 0, 0); return out;
    }
    /* Put a cut-out on a colour (or keep transparent with null). */
    function onColor(cut, color) {
        const c = document.createElement('canvas'); c.width = cut.width; c.height = cut.height;
        const x = c.getContext('2d'); if (color) { x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); }
        x.drawImage(cut, 0, 0); return c;
    }
    /* Scale a picture so its longest side is at most max px. */
    function cap(img, max) {
        const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, h));
        const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c;
    }
    window.SISEG = { auto, wall, onColor, cap };
})();
