/* Patch-based inpainting (multi-scale PatchMatch with voting, in the spirit
   of Wexler et al. / Barnes et al.). Fills the masked area with texture
   copied from the surroundings. Works on a cropped region around the mask. */
(function () {
    'use strict';
    const R = 3; // 7x7 patches
    function level(img, mask, w, h, init, iters) {
        // img: Float32Array w*h*3 (hole values = init), mask: Uint8Array w*h (1 = hole)
        const holes = []; for (let i = 0; i < w * h; i++) if (mask[i]) holes.push(i);
        if (!holes.length) return img;
        // valid sources: known pixels whose patch is inside the image and fully known (fallback: any known)
        const src = [];
        for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
            let ok = true; for (let dy = -R; dy <= R && ok; dy++) for (let dx = -R; dx <= R; dx++) if (mask[(y + dy) * w + x + dx]) { ok = false; break; }
            if (ok) src.push(y * w + x);
        }
        if (!src.length) for (let i = 0; i < w * h; i++) if (!mask[i]) src.push(i);
        if (!src.length) return img;
        const validSrc = new Uint8Array(w * h); src.forEach(i => { validSrc[i] = 1; });
        const nnf = new Int32Array(w * h).fill(-1), cost = new Float32Array(w * h).fill(Infinity);
        const dist = (p, q, best) => {
            const px = p % w, py = (p / w) | 0, qx = q % w, qy = (q / w) | 0; let s = 0, n = 0;
            for (let dy = -R; dy <= R; dy++) { const ay = py + dy, by = qy + dy; if (ay < 0 || ay >= h || by < 0 || by >= h) continue;
                for (let dx = -R; dx <= R; dx++) { const ax = px + dx, bx = qx + dx; if (ax < 0 || ax >= w || bx < 0 || bx >= w) continue;
                    const a = (ay * w + ax) * 3, b = (by * w + bx) * 3, e0 = img[a] - img[b], e1 = img[a + 1] - img[b + 1], e2 = img[a + 2] - img[b + 2];
                    s += e0 * e0 + e1 * e1 + e2 * e2; n++; } if (s > best * n * 1.2 + 1e-3 && n > 10) return Infinity; }
            return n ? s / n : Infinity;
        };
        const tryQ = (p, q) => { if (q < 0 || q >= w * h || !validSrc[q]) return; const d = dist(p, q, cost[p]); if (d < cost[p]) { cost[p] = d; nnf[p] = q; } };
        if (init) holes.forEach(p => { const q = init[p]; if (q >= 0) tryQ(p, q); });
        holes.forEach(p => { if (nnf[p] < 0) { for (let k = 0; k < 4; k++) tryQ(p, src[(Math.random() * src.length) | 0]); } });
        const vote = () => {
            const acc = new Float32Array(holes.length * 4);
            holes.forEach((p, hi) => {
                const px = p % w, py = (p / w) | 0;
                for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
                    const nx = px + dx, ny = py + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const nb = ny * w + nx;
                    if (!mask[nb] || nnf[nb] < 0) continue; const q = nnf[nb], qx = q % w - dx, qy = ((q / w) | 0) - dy; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
                    const s = (qy * w + qx) * 3, wgt = Math.exp(-cost[nb] / 800); acc[hi * 4] += img[s] * wgt; acc[hi * 4 + 1] += img[s + 1] * wgt; acc[hi * 4 + 2] += img[s + 2] * wgt; acc[hi * 4 + 3] += wgt;
                }
            });
            holes.forEach((p, hi) => { const W = acc[hi * 4 + 3]; if (W > 0) { img[p * 3] = acc[hi * 4] / W; img[p * 3 + 1] = acc[hi * 4 + 1] / W; img[p * 3 + 2] = acc[hi * 4 + 2] / W; } });
        };
        for (let it = 0; it < iters; it++) {
            holes.forEach(p => { cost[p] = nnf[p] >= 0 ? dist(p, nnf[p], Infinity) : Infinity; });
            const order = it % 2 ? holes.slice().reverse() : holes, s = it % 2 ? -1 : 1;
            for (const p of order) {
                const x = p % w;
                if (x - s >= 0 && x - s < w && mask[p - s] && nnf[p - s] >= 0) tryQ(p, nnf[p - s] + s);
                if (mask[p - s * w] && nnf[p - s * w] >= 0) tryQ(p, nnf[p - s * w] + s * w);
                let rad = Math.max(w, h); const q0 = nnf[p];
                while (rad >= 1 && q0 >= 0) { const qx = q0 % w + ((Math.random() * 2 - 1) * rad | 0), qy = ((q0 / w) | 0) + ((Math.random() * 2 - 1) * rad | 0); if (qx >= 0 && qy >= 0 && qx < w && qy < h) tryQ(p, qy * w + qx); rad = rad / 2 | 0; }
            }
            vote();
        }
        img.nnf = nnf; return img;
    }
    function down(img, mask, w, h) {
        const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Float32Array(W * H * 3), m = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            let r = 0, g = 0, b = 0, n = 0, hole = 0;
            for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const sx = Math.min(w - 1, x * 2 + dx), sy = Math.min(h - 1, y * 2 + dy), i = sy * w + sx; if (mask[i]) { hole = 1; continue; } r += img[i * 3]; g += img[i * 3 + 1]; b += img[i * 3 + 2]; n++; }
            const j = y * W + x; m[j] = hole; if (n) { o[j * 3] = r / n; o[j * 3 + 1] = g / n; o[j * 3 + 2] = b / n; }
        }
        return { img: o, mask: m, w: W, h: H };
    }
    function diffuse(img, mask, w, h) { // initial guess at the coarsest level
        for (let it = 0; it < 200; it++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!mask[i]) continue; let r = 0, g = 0, b = 0, n = 0;
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) return; const j = ny * w + nx; r += img[j * 3]; g += img[j * 3 + 1]; b += img[j * 3 + 2]; n++; });
            img[i * 3] = r / n; img[i * 3 + 1] = g / n; img[i * 3 + 2] = b / n; }
    }
    /* canvas: source (modified in place). maskData: Uint8Array w*h of the canvas. */
    function inpaint(canvas, maskFull, opt) {
        opt = opt || {}; const W = canvas.width, H = canvas.height;
        let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (maskFull[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return false;
        const pad = Math.max(30, Math.round(Math.max(x1 - x0, y1 - y0) * 1.2));
        x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
        const w = x1 - x0 + 1, h = y1 - y0 + 1, ctx = canvas.getContext('2d', { willReadFrequently: true }), id = ctx.getImageData(x0, y0, w, h), d = id.data;
        const img = new Float32Array(w * h * 3), mask = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; mask[i] = maskFull[(y + y0) * W + x + x0] ? 1 : 0; img[i * 3] = d[i * 4]; img[i * 3 + 1] = d[i * 4 + 1]; img[i * 3 + 2] = d[i * 4 + 2]; }
        const pyr = [{ img, mask, w, h }]; while (pyr[pyr.length - 1].w > 60 && pyr[pyr.length - 1].h > 60 && pyr.length < 8) { const t = pyr[pyr.length - 1]; pyr.push(down(t.img, t.mask, t.w, t.h)); }
        let prev = null;
        for (let L = pyr.length - 1; L >= 0; L--) {
            const t = pyr[L];
            if (!prev) diffuse(t.img, t.mask, t.w, t.h);
            else { // upsample previous fill as initial guess, and scale its NNF
                const init = new Int32Array(t.w * t.h).fill(-1);
                for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) { const i = y * t.w + x; const px = Math.min(prev.w - 1, x >> 1), py = Math.min(prev.h - 1, y >> 1), j = py * prev.w + px;
                    if (t.mask[i]) { t.img[i * 3] = prev.img[j * 3]; t.img[i * 3 + 1] = prev.img[j * 3 + 1]; t.img[i * 3 + 2] = prev.img[j * 3 + 2]; }
                    const q = prev.img.nnf ? prev.img.nnf[j] : -1; if (q >= 0) { const qx = Math.min(t.w - 1, (q % prev.w) * 2 + (x & 1)), qy = Math.min(t.h - 1, ((q / prev.w) | 0) * 2 + (y & 1)); init[i] = qy * t.w + qx; } }
                t.init = init;
            }
            level(t.img, t.mask, t.w, t.h, t.init || null, L === 0 ? (opt.fine || 4) : 6);
            prev = t;
        }
        for (let i = 0; i < w * h; i++) if (mask[i]) { d[i * 4] = img[i * 3]; d[i * 4 + 1] = img[i * 3 + 1]; d[i * 4 + 2] = img[i * 3 + 2]; }
        ctx.putImageData(id, x0, y0); return true;
    }
    window.SIINPAINT = { inpaint };
})();
