(function () {
    'use strict';
    const { $, download, drop, loadImage, canvasBlob, baseName } = window.SIT;
    const cv = $('#rdCanvas'); if (!cv) return;
    let img = null, file = null, boxes = [], cur = null;
    drop($('#rdDrop'), async files => { const f = files.find(x => /^image\//.test(x.type) || /\.hei[cf]$/i.test(x.name)); if (!f) return; try { img = await loadImage(f); } catch (e) { $('#rdCount').textContent = e.message; return; } file = f; boxes = []; $('#rdWork').hidden = false; draw(true); });
    /* Keep the hidden areas baked into one picture, so drawing a new box stays smooth on phones. */
    let baked = null;
    function bake() {
        baked = document.createElement('canvas'); baked.width = img.naturalWidth; baked.height = img.naturalHeight;
        const bx = baked.getContext('2d'); bx.drawImage(img, 0, 0);
        boxes.forEach(b => applyOn(baked, bx, b));
    }
    function applyOn(canvas, x, b) {
        const { x: X, y: Y, w, h, mode } = b; if (w < 2 || h < 2) return;
        if (mode === 'black' || mode === 'white') { x.fillStyle = mode === 'black' ? '#000' : '#fff'; x.fillRect(X, Y, w, h); return; }
        const W = canvas.width, t = document.createElement('canvas'), k = mode === 'pixel' ? Math.max(4, Math.round(Math.min(w, h) / 8)) : Math.max(3, Math.round(W / 120));
        t.width = Math.max(1, Math.round(w / k)); t.height = Math.max(1, Math.round(h / k)); t.getContext('2d').drawImage(canvas, X, Y, w, h, 0, 0, t.width, t.height);
        if (mode === 'pixel') { x.imageSmoothingEnabled = false; x.drawImage(t, X, Y, w, h); x.imageSmoothingEnabled = true; }
        else { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(t, X, Y, w, h); }
    }
    function draw(rebake) {
        if (!img) return;
        if (rebake || !baked) bake();
        if (cv.width !== baked.width) { cv.width = baked.width; cv.height = baked.height; }
        const x = cv.getContext('2d'); x.drawImage(baked, 0, 0);
        if (cur) { x.strokeStyle = '#0066ff'; x.lineWidth = Math.max(2, cv.width / 400); x.setLineDash([10, 6]); x.strokeRect(cur.x, cur.y, cur.w, cur.h); x.setLineDash([]); }
        $('#rdCount').textContent = boxes.length ? boxes.length + ' area' + (boxes.length > 1 ? 's' : '') + ' hidden' : 'Draw a box over what you want to hide.';
    }
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.style.touchAction = 'none'; cv.style.cursor = 'crosshair';
    let s = null;
    cv.addEventListener('pointerdown', e => { if (!img) return; cv.setPointerCapture(e.pointerId); s = at(e); cur = { x: s[0], y: s[1], w: 0, h: 0, mode: $('#rdForm').elements.mode.value }; });
    cv.addEventListener('pointermove', e => { if (!s) return; const p = at(e); cur.x = Math.min(s[0], p[0]); cur.y = Math.min(s[1], p[1]); cur.w = Math.abs(p[0] - s[0]); cur.h = Math.abs(p[1] - s[1]); draw(); });
    const done = () => { const add = cur && cur.w > 4 && cur.h > 4; if (add) boxes.push(cur); cur = null; s = null; draw(add); };
    cv.addEventListener('pointerup', done); cv.addEventListener('pointercancel', done);
    $('#rdUndo').addEventListener('click', () => { boxes.pop(); draw(true); });
    $('#rdClear').addEventListener('click', () => { boxes = []; draw(true); });
    $('#rdSave').addEventListener('click', async () => { if (!img) return; cur = null; draw(); download(await canvasBlob(cv, 'image/jpeg', 0.92), baseName(file.name) + '-hidden.jpg'); });
})();
