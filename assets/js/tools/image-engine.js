/* Shared image helpers for the exam photo maker and the image compressor:
   a drag/zoom cropper, size-targeted JPEG encoding and signature clean-up.
   All work happens on <canvas> in the browser. */
(function () {
    'use strict';
    const toBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));

    /* Encode so the file lands inside [minB, maxB] bytes where possible.
       JPEG/WebP: binary search on quality. If even the best quality is under
       the minimum, pad with a JPEG comment segment (valid file, same picture). */
    async function encodeToRange(canvas, type, minB, maxB) {
        if (type === 'image/png') {
            const b = await toBlob(canvas, type);
            return { blob: b, quality: null, padded: false, fits: (!maxB || b.size <= maxB) && b.size >= (minB || 0) };
        }
        let lo = 0.05, hi = 1, best = null, bestQ = 1;
        let top = await toBlob(canvas, type, 1);
        if (!maxB || top.size <= maxB) {
            if (top.size >= (minB || 0)) {
                // largest quality is fine; but keep files modest: aim for under max
                return { blob: top, quality: 1, padded: false, fits: true };
            }
            if (type === 'image/jpeg' && minB) {
                const padded = await padJpeg(top, minB + Math.min(1024, Math.max(200, (maxB - minB) / 4 || 512)));
                return { blob: padded, quality: 1, padded: true, fits: !maxB || padded.size <= maxB };
            }
            return { blob: top, quality: 1, padded: false, fits: false };
        }
        for (let i = 0; i < 12; i++) {
            const q = (lo + hi) / 2;
            const b = await toBlob(canvas, type, q);
            if (b.size > maxB) hi = q; else { best = b; bestQ = q; lo = q; if (minB && b.size >= minB && maxB - b.size < (maxB - minB) * 0.25) break; }
        }
        if (!best) {
            const b = await toBlob(canvas, type, 0.05);
            return { blob: b, quality: 0.05, padded: false, fits: b.size <= maxB, tooBig: b.size > maxB };
        }
        if (minB && best.size < minB && type === 'image/jpeg') {
            const padded = await padJpeg(best, minB + 256);
            return { blob: padded, quality: bestQ, padded: true, fits: padded.size <= maxB };
        }
        return { blob: best, quality: bestQ, padded: false, fits: !minB || best.size >= minB };
    }

    async function padJpeg(blob, target) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        let need = target - buf.length;
        if (need <= 0) return blob;
        const parts = [buf.slice(0, 2)];
        while (need > 4) {
            const len = Math.min(65533, need - 4);
            const seg = new Uint8Array(len + 4);
            seg[0] = 0xFF; seg[1] = 0xFE; seg[2] = ((len + 2) >> 8) & 0xFF; seg[3] = (len + 2) & 0xFF;
            seg.fill(0x20, 4);
            parts.push(seg); need -= seg.length;
        }
        parts.push(buf.slice(2));
        return new Blob(parts, { type: 'image/jpeg' });
    }

    /* Signature clean-up: grey, shadowy paper → white; ink → dark. */
    function cleanSignature(canvas) {
        const ctx = canvas.getContext('2d');
        const im = ctx.getImageData(0, 0, canvas.width, canvas.height), d = im.data;
        const hist = new Uint32Array(256), n = d.length / 4;
        const L = new Uint8Array(n);
        for (let i = 0, j = 0; i < d.length; i += 4, j++) { const l = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; L[j] = l; hist[l]++; }
        const pct = p => { let c = 0, t = n * p; for (let v = 0; v < 256; v++) { c += hist[v]; if (c >= t) return v; } return 255; };
        const ink = pct(0.01), paper = pct(0.6);
        const span = Math.max(20, paper - ink);
        for (let i = 0, j = 0; i < d.length; i += 4, j++) {
            let t = (L[j] - ink) / span;               // 0 = ink, 1 = paper
            t = t >= 0.78 ? 1 : Math.max(0, t / 0.78);  // push light greys to white
            const v = Math.round(255 * Math.pow(t, 1.6));
            d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
        }
        ctx.putImageData(im, 0, 0);
    }

    /* Cropper: fixed aspect frame; image dragged and zoomed under it. */
    function Cropper(canvas, onChange) {
        this.c = canvas; this.ctx = canvas.getContext('2d'); this.img = null; this.src = null;
        this.zoom = 1; this.ox = 0; this.oy = 0; this.fit = false; this.onChange = onChange || (() => {});
        let drag = null; const pts = new Map(); let pinch = null;
        canvas.style.touchAction = 'none'; canvas.style.cursor = 'grab';
        const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
        canvas.addEventListener('pointerdown', e => {
            if (!this.img && !this.src) return;
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
            if (pts.size === 2) { drag = null; pinch = { d: dist(), z: this.zoom }; }
            else if (pts.size === 1) { drag = { x: e.clientX, y: e.clientY, ox: this.ox, oy: this.oy }; canvas.style.cursor = 'grabbing'; }
        });
        canvas.addEventListener('pointermove', e => {
            if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pinch && pts.size >= 2) { this.setZoom(pinch.z * dist() / pinch.d); this.onChange(true); return; }
            if (!drag) return;
            const r = canvas.getBoundingClientRect();
            this.ox = drag.ox + (e.clientX - drag.x) / r.width; this.oy = drag.oy + (e.clientY - drag.y) / r.height;
            this.clamp(); this.draw(); this.onChange();
        });
        const end = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (pts.size === 1) { const p = [...pts.values()][0]; drag = { x: p.x, y: p.y, ox: this.ox, oy: this.oy }; } else if (!pts.size) { drag = null; canvas.style.cursor = 'grab'; } };
        canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
        canvas.addEventListener('wheel', e => { if (!this.src) return; e.preventDefault(); this.setZoom(this.zoom * (e.deltaY < 0 ? 1.06 : 0.94)); this.onChange(true); }, { passive: false });
    }
    Cropper.prototype.load = function (img) {
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0); this.img = img; this.src = c; this.zoom = 1; this.ox = this.oy = 0; this.fit = false; this.draw();
    };
    Cropper.prototype.rotate = function () {
        if (!this.src) return;
        const s = this.src, c = document.createElement('canvas'); c.width = s.height; c.height = s.width;
        const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(s, 0, 0);
        this.src = c; this.ox = this.oy = 0; this.draw();
    };
    Cropper.prototype.setAspect = function (w, h) {
        const W = 300, H = Math.round(300 * h / w);
        const max = 380; let cw = W, ch = H;
        if (ch > max) { ch = max; cw = Math.round(max * w / h); }
        /* Sharp on high-density phone screens: draw at device pixels, show at CSS size. */
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        this.c.width = Math.round(cw * dpr); this.c.height = Math.round(ch * dpr); this.c.style.width = cw + 'px'; this.c.style.aspectRatio = cw + ' / ' + ch;
        if (this.onAspect) this.onAspect(); this.draw();
    };
    Cropper.prototype.setZoom = function (z) { this.zoom = Math.min(6, Math.max(0.2, z)); this.clamp(); this.draw(); };
    /* Keep the photo covering the whole frame (no white gaps) unless it is
       zoomed out below the frame or "fit" is on. */
    Cropper.prototype.clamp = function () {
        if (!this.src || this.fit || this.free) return;
        const W = this.c.width, H = this.c.height, iw = this.src.width, ih = this.src.height, s = Math.max(W / iw, H / ih) * this.zoom;
        const mx = (iw * s - W) / (2 * W), my = (ih * s - H) / (2 * H);
        if (mx >= 0) this.ox = Math.max(-mx, Math.min(mx, this.ox));
        if (my >= 0) this.oy = Math.max(-my, Math.min(my, this.oy));
    };
    Cropper.prototype.paint = function (ctx, W, H, bg) {
        ctx.fillStyle = bg || '#ffffff'; ctx.fillRect(0, 0, W, H);
        if (!this.src) return;
        const iw = this.src.width, ih = this.src.height;
        const base = this.fit ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
        const s = base * this.zoom;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(this.src, W / 2 - iw * s / 2 + this.ox * W, H / 2 - ih * s / 2 + this.oy * H, iw * s, ih * s);
    };
    Cropper.prototype.draw = function () {
        const { c, ctx } = this;
        if (!this.src) { ctx.fillStyle = '#F1F5F9'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = '#94A3B8'; ctx.font = Math.round(c.width / 21) + 'px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Your photo appears here', c.width / 2, c.height / 2); return; }
        this.paint(ctx, c.width, c.height);
    };
    /* Render the crop at an exact output size, with downscaling in steps
       for a sharp result when the source is much larger. */
    Cropper.prototype.render = function (W, H) {
        const out = document.createElement('canvas'); out.width = W; out.height = H;
        const big = document.createElement('canvas');
        const k = Math.max(1, Math.min(4, Math.floor(Math.min(this.src.width / W, this.src.height / H) / 2)));
        big.width = W * k; big.height = H * k;
        this.paint(big.getContext('2d'), big.width, big.height);
        const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, W, H);
        return out;
    };

    window.SIIMG = { encodeToRange, padJpeg, cleanSignature, Cropper, toBlob };
})();
