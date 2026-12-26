/* Signature pad: smooth pressure-like strokes on a canvas, used by
   Sign & Fill PDF and the Signature Maker. Returns a trimmed transparent canvas. */
(function () {
    'use strict';
    function SignPad(canvas, opt) {
        opt = opt || {};
        this.c = canvas; this.x = canvas.getContext('2d'); this.color = opt.color || '#0b2a6b'; this.width = opt.width || 3; this.strokes = [];
        const dpr = Math.min(3, window.devicePixelRatio || 1); this.dpr = dpr;
        /* Keep strokes in CSS pixels so a resize (phone rotation) keeps the drawing in place. */
        let lw = 0;
        const fit = () => { const r = canvas.getBoundingClientRect(); if (!r.width || (Math.round(r.width) === lw && canvas.height === Math.round(r.height * dpr))) return; const k = lw ? r.width / lw : 1; lw = Math.round(r.width); canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); if (k !== 1) this.strokes.forEach(s => s.pts.forEach(p => { p.x *= k; p.y *= k; })); this.redraw(); };
        this.fit = fit; fit(); window.addEventListener('resize', fit);
        let cur = null;
        canvas.style.touchAction = 'none';
        const pt = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr, t: e.timeStamp }; };
        canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); cur = { color: this.color, width: this.width, pts: [pt(e)] }; this.strokes.push(cur); });
        canvas.addEventListener('pointermove', e => { if (!cur) return; (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).forEach(ev => cur.pts.push(pt(ev))); this.redraw(); });
        const end = () => { if (cur && opt.onChange) opt.onChange(); cur = null; };
        canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    }
    SignPad.prototype.redraw = function () {
        const x = this.x, d = this.dpr; x.clearRect(0, 0, this.c.width, this.c.height); x.lineCap = x.lineJoin = 'round';
        this.strokes.forEach(s => {
            const p = s.pts; x.strokeStyle = s.color;
            if (p.length === 1) { x.fillStyle = s.color; x.beginPath(); x.arc(p[0].x, p[0].y, s.width * d / 2, 0, 7); x.fill(); return; }
            for (let i = 1; i < p.length; i++) {
                const dt = Math.max(1, p[i].t - p[i - 1].t), v = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y) / dt;
                x.lineWidth = Math.max(0.45, Math.min(1.35, 1.25 - v * 0.12)) * s.width * d;
                x.beginPath();
                const m0 = i > 1 ? { x: (p[i - 2].x + p[i - 1].x) / 2, y: (p[i - 2].y + p[i - 1].y) / 2 } : p[i - 1], m1 = { x: (p[i - 1].x + p[i].x) / 2, y: (p[i - 1].y + p[i].y) / 2 };
                x.moveTo(m0.x, m0.y); x.quadraticCurveTo(p[i - 1].x, p[i - 1].y, m1.x, m1.y); x.stroke();
            }
        });
    };
    SignPad.prototype.undo = function () { this.strokes.pop(); this.redraw(); };
    SignPad.prototype.clear = function () { this.strokes = []; this.redraw(); };
    SignPad.prototype.isEmpty = function () { return !this.strokes.length; };
    SignPad.prototype.setColor = function (c) { this.color = c; this.strokes.forEach(s => { s.color = c; }); this.redraw(); };
    /* Crop to ink with a small margin; optional scale for print sharpness. */
    function trim(src, pad) {
        pad = pad == null ? 8 : pad;
        const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return null;
        x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
        const c = document.createElement('canvas'); c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
        c.getContext('2d').drawImage(src, x0, y0, c.width, c.height, 0, 0, c.width, c.height); return c;
    }
    SignPad.prototype.export = function () { return trim(this.c, 10); };
    /* Draw text as a transparent PNG canvas (any script, any installed font). */
    function textCanvas(text, font, color, px, italic) {
        px = px || 96; const st = italic ? 'italic ' : ''; const m = document.createElement('canvas').getContext('2d'); m.font = st + px + 'px ' + font;
        const lines = String(text).split('\n'), w = Math.max(...lines.map(l => m.measureText(l).width)) + px, h = lines.length * px * 1.35 + px * 0.4;
        const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h);
        const x = c.getContext('2d'); x.font = st + px + 'px ' + font; x.fillStyle = color; x.textBaseline = 'top';
        lines.forEach((l, i) => x.fillText(l, px / 2, px * 0.2 + i * px * 1.35));
        return trim(c, 6) || c;
    }
    window.SISIGN = { SignPad, trim, textCanvas };
})();
