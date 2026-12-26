(function () {
    'use strict';
    const { $, download, drop, loadImage, canvasBlob, baseName } = window.SIT;
    const view = $('#peView'); if (!view) return;
    let work = null, orig = null, mask = null, ovl = null, file = null, hist = [], tool = 'brush';
    const msg = (t, c) => { const m = $('#peMsg'); m.className = c || 't-note'; m.textContent = t; };
    drop($('#peDrop'), async files => {
        const f = files.find(x => /^image\//.test(x.type)); if (!f) return; file = f; const img = await loadImage(f);
        const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)); work = document.createElement('canvas'); work.width = Math.round(img.naturalWidth * k); work.height = Math.round(img.naturalHeight * k);
        work.getContext('2d').drawImage(img, 0, 0, work.width, work.height); orig = document.createElement('canvas'); orig.width = work.width; orig.height = work.height; orig.getContext('2d').drawImage(work, 0, 0);
        mask = new Uint8Array(work.width * work.height); ovl = document.createElement('canvas'); ovl.width = work.width; ovl.height = work.height; hist = []; $('#peWork').hidden = false; paint(); msg('Paint over the date, text or object you want to remove, then press Erase.');
    });
    function paint(showOrig) {
        view.width = work.width; view.height = work.height; const x = view.getContext('2d'); x.drawImage(showOrig ? orig : work, 0, 0);
        if (showOrig) return; x.globalAlpha = 0.6; x.drawImage(ovl, 0, 0); x.globalAlpha = 1; $('#peGo').disabled = !mask.some(v => v);
    }
    function redrawOverlay() {
        const o = ovl.getContext('2d'), id = o.createImageData(ovl.width, ovl.height), d = id.data;
        for (let i = 0; i < mask.length; i++) if (mask[i]) { d[i * 4] = 255; d[i * 4 + 1] = 20; d[i * 4 + 2] = 70; d[i * 4 + 3] = 255; }
        o.putImageData(id, 0, 0);
    }
    document.querySelectorAll('[name=peTool]').forEach(r => r.addEventListener('change', () => { tool = r.value; }));
    const at = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height]; };
    function dab(px, py, val) { const rad = Math.max(2, +$('#peSize').value / 100 * Math.min(work.width, work.height) * 0.08); const W = work.width, H = work.height;
        for (let y = Math.max(0, py - rad | 0); y <= Math.min(H - 1, py + rad); y++) for (let x = Math.max(0, px - rad | 0); x <= Math.min(W - 1, px + rad); x++) if ((x - px) ** 2 + (y - py) ** 2 <= rad * rad) mask[y * W + (x | 0)] = val; }
    let down = false, lastP = null;
    view.style.touchAction = 'none'; view.style.cursor = 'crosshair';
    view.addEventListener('pointerdown', e => { if (!work) return; view.setPointerCapture(e.pointerId); const [px, py] = at(e);
        if (tool === 'color') return pickColor(px | 0, py | 0);
        down = true; lastP = [px, py]; dab(px, py, tool === 'brush' ? 1 : 0); paint(); });
    view.addEventListener('pointermove', e => { if (!down) return; const [px, py] = at(e); const steps = Math.ceil(Math.hypot(px - lastP[0], py - lastP[1]) / 3); for (let i = 1; i <= steps; i++) dab(lastP[0] + (px - lastP[0]) * i / steps, lastP[1] + (py - lastP[1]) * i / steps, tool === 'brush' ? 1 : 0); lastP = [px, py]; paint(); });
    view.addEventListener('pointerup', () => { down = false; });
    /* Select every pixel close to the tapped colour (e.g. an orange date stamp), then grow it a little. */
    function pickColor(px, py) {
        const W = work.width, H = work.height, d = work.getContext('2d').getImageData(0, 0, W, H).data, i0 = (py * W + px) * 4, c = [d[i0], d[i0 + 1], d[i0 + 2]], tol = +$('#peTol').value;
        const near = i => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) <= tol * 3;
        const local = $('#peLocal').checked, R = Math.round(Math.min(W, H) * 0.18); let n = 0;
        const sel = new Uint8Array(W * H);
        for (let y = local ? Math.max(0, py - R) : 0; y < (local ? Math.min(H, py + R) : H); y++) for (let x = local ? Math.max(0, px - R * 2) : 0; x < (local ? Math.min(W, px + R * 2) : W); x++) if (near((y * W + x) * 4)) { sel[y * W + x] = 1; n++; }
        for (let k = 0; k < 2; k++) { const g = sel.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!g[i] && (g[i - 1] || g[i + 1] || g[i - W] || g[i + W])) sel[i] = 1; } }
        for (let i = 0; i < sel.length; i++) if (sel[i]) mask[i] = 1;
        redrawOverlay(); paint(); msg(n ? 'Selected ' + n.toLocaleString('en-IN') + ' pixels of that colour. Adjust "colour range" if too much or too little is marked.' : 'Nothing matched; raise the colour range.');
    }
    $('#peClear').addEventListener('click', () => { mask.fill(0); redrawOverlay(); paint(); });
    $('#peGo').addEventListener('click', async () => {
        const snap = document.createElement('canvas'); snap.width = work.width; snap.height = work.height; snap.getContext('2d').drawImage(work, 0, 0); hist.push(snap); if (hist.length > 10) hist.shift();
        // grow the mask by 2px so anti-aliased edges of text go too
        const W = work.width, H = work.height, m = mask.slice(); for (let k = 0; k < 2; k++) { const g = m.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!g[i] && (g[i - 1] || g[i + 1] || g[i - W] || g[i + W])) m[i] = 1; } }
        msg('Erasing… large areas can take a few seconds.'); $('#peGo').disabled = true; await new Promise(r => setTimeout(r, 30));
        const t0 = performance.now(); window.SIINPAINT.inpaint(work, m, { fine: +$('#peQ').value }); mask.fill(0); redrawOverlay(); paint();
        msg('Done in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s. Paint again over anything left and erase once more for a cleaner result.', 't-ok'); $('#peUndo').disabled = false; $('#peSave').disabled = false;
    });
    $('#peUndo').addEventListener('click', () => { const s = hist.pop(); if (!s) return; work.getContext('2d').drawImage(s, 0, 0); paint(); $('#peUndo').disabled = !hist.length; });
    const cmp = $('#peCmp'); ['pointerdown', 'pointerup', 'pointerleave'].forEach(ev => cmp.addEventListener(ev, () => work && paint(ev === 'pointerdown')));
    $('#peSave').addEventListener('click', async () => { const t = /png/.test(file.type) ? 'image/png' : 'image/jpeg'; download(await canvasBlob(work, t, 0.93), baseName(file.name) + '-cleaned.' + (t === 'image/png' ? 'png' : 'jpg')); });
})();
