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
    /* Box mean of radius r (separable running sums). */
    function box(src, W, H, r) {
        const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
        for (let y = 0; y < H; y++) {
            const o = y * W; let s = 0;
            for (let x = -r; x <= r; x++) s += src[o + Math.min(W - 1, Math.max(0, x))];
            for (let x = 0; x < W; x++) { tmp[o + x] = s / (2 * r + 1); s += src[o + Math.min(W - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; }
        }
        for (let x = 0; x < W; x++) {
            let s = 0;
            for (let y = -r; y <= r; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
            for (let y = 0; y < H; y++) { out[y * W + x] = s / (2 * r + 1); s += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]; }
        }
        return out;
    }
    /* Guided filter (He, Sun & Tang): edge-aware smoothing of p guided by I. */
    function guided(I, p, W, H, r, eps) {
        const N = W * H, II = new Float32Array(N), Ip = new Float32Array(N);
        for (let i = 0; i < N; i++) { II[i] = I[i] * I[i]; Ip[i] = I[i] * p[i]; }
        const mI = box(I, W, H, r), mp = box(p, W, H, r), mII = box(II, W, H, r), mIp = box(Ip, W, H, r);
        const A = new Float32Array(N), B = new Float32Array(N);
        for (let i = 0; i < N; i++) { const v = mII[i] - mI[i] * mI[i], c = mIp[i] - mI[i] * mp[i]; A[i] = c / (v + eps); B[i] = mp[i] - A[i] * mI[i]; }
        const mA = box(A, W, H, r), mB = box(B, W, H, r), q = new Float32Array(N);
        for (let i = 0; i < N; i++) q[i] = mA[i] * I[i] + mB[i];
        return q;
    }
    const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    async function auto(src) {
        const s = await model();
        const W = src.width, H = src.height;
        const mask = await new Promise((res, rej) => { pending = res; s.send({ image: src }).catch(rej); setTimeout(() => rej(new Error('timeout')), 30000); });
        const m = document.createElement('canvas'); m.width = W; m.height = H;
        const mx = m.getContext('2d'); mx.imageSmoothingQuality = 'high';
        mx.drawImage(mask, 0, 0, W, H);
        const md = mx.getImageData(0, 0, W, H).data;
        const out = document.createElement('canvas'); out.width = W; out.height = H;
        const ox = out.getContext('2d'); ox.drawImage(src, 0, 0);
        const od = ox.getImageData(0, 0, W, H), a = od.data, N = W * H;
        /* The model sees the photo at 256 px, so its edge is soft and blocky.
           A guided filter snaps that edge to the real outline in the photo
           (hair, ears, shoulders) using the photo's own light and dark. */
        const I = new Float32Array(N), P = new Float32Array(N);
        for (let i = 0, j = 0; j < N; i += 4, j++) { I[j] = (a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114) / 255; P[j] = md[i] / 255; }
        const T = window.__segT || {};
        const q = guided(I, P, W, H, T.r || Math.max(3, Math.round(Math.max(W, H) / 55)), T.eps || 2e-4);
        const lo = T.lo || 0.42, hi = T.hi || 0.62, A = new Float32Array(N);
        for (let j = 0; j < N; j++) A[j] = smooth(lo, hi, q[j]);
        /* Remove the light fringe: edge pixels take their colour from the solid
           person pixels next to them, not from the old background. */
        const solid = new Float32Array(N), R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
        for (let i = 0, j = 0; j < N; i += 4, j++) { const w = A[j] > 0.97 ? 1 : 0; solid[j] = w; R[j] = a[i] * w; G[j] = a[i + 1] * w; B[j] = a[i + 2] * w; }
        const rr = Math.max(2, Math.round(Math.max(W, H) / 200)), sw = box(solid, W, H, rr), sr = box(R, W, H, rr), sg = box(G, W, H, rr), sb = box(B, W, H, rr);
        for (let i = 0, j = 0; j < N; i += 4, j++) {
            const al = A[j];
            if (al > 0.01 && al < 0.97 && sw[j] > 0.02) { const k = Math.min(1, (1 - al) * 1.6); a[i] = a[i] * (1 - k) + sr[j] / sw[j] * k; a[i + 1] = a[i + 1] * (1 - k) + sg[j] / sw[j] * k; a[i + 2] = a[i + 2] * (1 - k) + sb[j] / sw[j] * k; }
            a[i + 3] = Math.round(255 * al);
        }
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
