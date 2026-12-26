(function () {
    'use strict';
    const { $, download, drop, loadImage, canvasBlob, esc } = window.SIT;
    const cv = $('#clCanvas'); if (!cv) return;
    let photos = [], cells = [];
    const msg = t => { $('#clMsg').textContent = t; };
    const row = (n, y, h, x0 = 0, w = 1) => Array.from({ length: n }, (_, i) => [x0 + w * i / n, y, w / n, h]);
    function grid(n) { const c = Math.ceil(Math.sqrt(n)), r = Math.ceil(n / c), out = []; let k = 0; for (let j = 0; j < r; j++) { const inRow = Math.min(c, n - k); out.push(...row(inRow, j / r, 1 / r)); k += inRow; } return out; }
    function layouts(n) {
        if (n < 2) return { single: [[0, 0, 1, 1]] };
        const L = { grid: grid(n) };
        L.heroTop = [[0, 0, 1, 0.6], ...(n - 1 <= 4 ? row(n - 1, 0.6, 0.4) : [...row(Math.ceil((n - 1) / 2), 0.6, 0.2), ...row(Math.floor((n - 1) / 2), 0.8, 0.2)])];
        L.heroLeft = [[0, 0, 0.6, 1], ...Array.from({ length: n - 1 }, (_, i) => [0.6, i / (n - 1), 0.4, 1 / (n - 1)])];
        if (n === 2) L.stack = [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]];
        if (n === 3) L.cols = row(3, 0, 1);
        if (n >= 4 && n <= 6) L.rows = Array.from({ length: n }, (_, i) => [0, i / n, 1, 1 / n]);
        return L;
    }
    const names = { single: 'Single', grid: 'Grid', heroTop: 'Big on top', heroLeft: 'Big on left', stack: 'Stacked', cols: 'Three columns', rows: 'Strips' };
    function fillLayouts() {
        const L = layouts(photos.length), sel = $('#clLayout'), cur = sel.value;
        sel.innerHTML = Object.keys(L).map(k => '<option value="' + k + '">' + names[k] + '</option>').join('');
        if (L[cur]) sel.value = cur;
    }
    drop($('#clDrop'), async files => {
        for (const f of files.filter(x => /^image\//.test(x.type) || /\.hei[cf]$/i.test(x.name))) { if (photos.length >= 9) { msg('Up to 9 photos.'); break; } try { photos.push({ img: await loadImage(f), ox: 0.5, oy: 0.5, z: 1 }); } catch (e) { msg(e.message); } }
        fillLayouts(); $('#clList').innerHTML = photos.map((p, i) => '<div class="t-thumb"><img alt="Photo ' + (i + 1) + '" src="' + esc(p.img.src) + '"><button type="button" class="t-btn" data-rm="' + i + '">Remove</button></div>').join('');
        draw();
    });
    $('#clList').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; photos.splice(+b.dataset.rm, 1); fillLayouts(); b.closest('.t-thumb').remove(); $('#clList').querySelectorAll('[data-rm]').forEach((x, i) => { x.dataset.rm = i; }); draw(); });
    $('#clShuffle').addEventListener('click', () => { photos.sort(() => Math.random() - 0.5); draw(); });
    const SZ = { sq: [2048, 2048], pt: [1620, 2025], ls: [2048, 1365], st: [1080, 1920], a4: [2480, 3508] };
    function rr(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }
    function draw() {
        const [W, H] = SZ[$('#clSize').value]; cv.width = W; cv.height = H; const x = cv.getContext('2d');
        x.fillStyle = $('#clBg').value; x.fillRect(0, 0, W, H);
        const cap = $('#clCap').value.trim(), capH = cap ? Math.round(H * 0.09) : 0, g = +$('#clGap').value / 100 * Math.min(W, H) * 0.05, rad = +$('#clRad').value / 100 * Math.min(W, H) * 0.06;
        const L = layouts(photos.length)[$('#clLayout').value] || layouts(photos.length).grid || [];
        cells = [];
        if (!photos.length) { x.fillStyle = '#94a3b8'; x.font = Math.round(W / 30) + 'px Arial'; x.textAlign = 'center'; x.fillText('Add 2 to 9 photos', W / 2, H / 2); return; }
        const AW = W - g, AH = H - capH - g;
        L.forEach((r, i) => {
            const p = photos[i]; if (!p) return;
            const X = g + r[0] * AW, Y = g + r[1] * AH, CW = r[2] * AW - g, CH = r[3] * AH - g; cells.push({ X, Y, CW, CH, p });
            x.save(); rr(x, X, Y, CW, CH, rad); x.clip();
            const s = Math.max(CW / p.img.naturalWidth, CH / p.img.naturalHeight) * p.z, iw = p.img.naturalWidth * s, ih = p.img.naturalHeight * s;
            x.imageSmoothingQuality = 'high'; x.drawImage(p.img, X - (iw - CW) * p.ox, Y - (ih - CH) * p.oy, iw, ih); x.restore();
        });
        if (cap) { x.fillStyle = $('#clCapC').value; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 ' + Math.round(capH * 0.45) + "px Arial, 'Noto Sans Bengali', 'Nirmala UI', 'Noto Sans Devanagari', sans-serif"; x.fillText(cap, W / 2, H - capH / 2 - g / 2, W * 0.92); }
    }
    // drag inside a cell to move that photo, wheel to zoom
    let drag = null;
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    const hit = (px, py) => cells.find(c => px >= c.X && px <= c.X + c.CW && py >= c.Y && py <= c.Y + c.CH);
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', e => { const [px, py] = at(e), c = hit(px, py); if (!c) return; cv.setPointerCapture(e.pointerId); drag = { c, px, py, ox: c.p.ox, oy: c.p.oy }; });
    cv.addEventListener('pointermove', e => { if (!drag) return; const [px, py] = at(e), c = drag.c; c.p.ox = Math.max(0, Math.min(1, drag.ox - (px - drag.px) / c.CW)); c.p.oy = Math.max(0, Math.min(1, drag.oy - (py - drag.py) / c.CH)); draw(); });
    cv.addEventListener('pointerup', () => { drag = null; });
    cv.addEventListener('pointercancel', () => { drag = null; });
    cv.addEventListener('wheel', e => { const [px, py] = at(e), c = hit(px, py); if (!c) return; e.preventDefault(); c.p.z = Math.max(1, Math.min(4, c.p.z * (e.deltaY < 0 ? 1.08 : 0.93))); draw(); }, { passive: false });
    ['clLayout', 'clSize', 'clBg', 'clGap', 'clRad', 'clCap', 'clCapC'].forEach(id => $('#' + id).addEventListener('input', draw));
    $('#clSave').addEventListener('click', async () => { if (photos.length) download(await canvasBlob(cv, $('#clFmt').value, 0.92), 'collage.' + ($('#clFmt').value === 'image/png' ? 'png' : 'jpg')); });
    draw();
})();
