(function () {
    'use strict';
    const { $, download, drop, loadImage, canvasBlob, baseName } = window.SIT;
    const cv = $('#rdCanvas'); if (!cv) return;
    let img = null, file = null, boxes = [], cur = null;
    drop($('#rdDrop'), async files => { const f = files.find(x => /^image\//.test(x.type)); if (!f) return; file = f; img = await loadImage(f); boxes = []; $('#rdWork').hidden = false; draw(); });
    function apply(x, b, W) {
        const { x: X, y: Y, w, h, mode } = b; if (w < 2 || h < 2) return;
        if (mode === 'black' || mode === 'white') { x.fillStyle = mode === 'black' ? '#000' : '#fff'; x.fillRect(X, Y, w, h); return; }
        const t = document.createElement('canvas'), k = mode === 'pixel' ? Math.max(4, Math.round(Math.min(w, h) / 8)) : Math.max(3, Math.round(W / 120));
        if (mode === 'pixel') { t.width = Math.max(1, Math.round(w / k)); t.height = Math.max(1, Math.round(h / k)); t.getContext('2d').drawImage(cv, X, Y, w, h, 0, 0, t.width, t.height); x.imageSmoothingEnabled = false; x.drawImage(t, X, Y, w, h); x.imageSmoothingEnabled = true; }
        else { // strong blur by down/up sampling several times (works without ctx.filter)
            t.width = Math.max(1, Math.round(w / k)); t.height = Math.max(1, Math.round(h / k)); const tx = t.getContext('2d'); tx.drawImage(cv, X, Y, w, h, 0, 0, t.width, t.height);
            for (let i = 0; i < 3; i++) tx.drawImage(t, 0, 0, t.width, t.height, 0, 0, t.width, t.height);
            x.drawImage(t, X, Y, w, h);
        }
    }
    function draw() {
        cv.width = img.naturalWidth; cv.height = img.naturalHeight; const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
        boxes.forEach(b => apply(x, b, cv.width));
        if (cur) { x.strokeStyle = '#0066ff'; x.lineWidth = Math.max(2, cv.width / 400); x.setLineDash([10, 6]); x.strokeRect(cur.x, cur.y, cur.w, cur.h); x.setLineDash([]); }
        $('#rdCount').textContent = boxes.length ? boxes.length + ' area' + (boxes.length > 1 ? 's' : '') + ' hidden' : 'Draw a box over what you want to hide.';
    }
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.style.touchAction = 'none'; cv.style.cursor = 'crosshair';
    let s = null;
    cv.addEventListener('pointerdown', e => { if (!img) return; cv.setPointerCapture(e.pointerId); s = at(e); cur = { x: s[0], y: s[1], w: 0, h: 0, mode: $('#rdForm').elements.mode.value }; });
    cv.addEventListener('pointermove', e => { if (!s) return; const p = at(e); cur.x = Math.min(s[0], p[0]); cur.y = Math.min(s[1], p[1]); cur.w = Math.abs(p[0] - s[0]); cur.h = Math.abs(p[1] - s[1]); draw(); });
    cv.addEventListener('pointerup', () => { if (cur && cur.w > 4 && cur.h > 4) boxes.push(cur); cur = null; s = null; draw(); });
    $('#rdUndo').addEventListener('click', () => { boxes.pop(); draw(); });
    $('#rdClear').addEventListener('click', () => { boxes = []; draw(); });
    $('#rdSave').addEventListener('click', async () => { if (!img) return; cur = null; draw(); download(await canvasBlob(cv, 'image/jpeg', 0.92), baseName(file.name) + '-hidden.jpg'); });
})();
