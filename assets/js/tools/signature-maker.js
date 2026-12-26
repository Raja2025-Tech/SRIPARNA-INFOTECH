(function () {
    'use strict';
    const { $, download, canvasBlob } = window.SIT;
    const { SignPad, textCanvas, trim } = window.SISIGN;
    const { encodeToRange } = window.SIIMG;
    const padEl = $('#smPad'); if (!padEl) return;
    const pad = new SignPad(padEl, { width: 3, onChange: () => preview() });
    let mode = 'draw';
    document.querySelectorAll('#smTabs [role=tab]').forEach(t => t.addEventListener('click', () => { mode = t.id === 'tab-sm-type' ? 'type' : 'draw'; if (mode === 'draw') setTimeout(() => pad.fit(), 0); preview(); }));
    $('#smUndo').addEventListener('click', () => { pad.undo(); preview(); });
    $('#smClear').addEventListener('click', () => { pad.clear(); preview(); });
    $('#smInk').addEventListener('input', e => { pad.setColor(e.target.value); preview(); });
    $('#smWidth').addEventListener('input', e => { pad.width = +e.target.value; pad.strokes.forEach(s => { s.width = pad.width; }); pad.redraw(); preview(); });
    /* Signature fonts ship with the site (SIL Open Font Licence), so every phone shows the same style. */
    const FF = [['SIT Great Vibes', 'great-vibes'], ['SIT Allura', 'allura'], ['SIT Dancing Script', 'dancing-script'], ['SIT Alex Brush', 'alex-brush'], ['SIT Mr Dafoe', 'mr-dafoe'], ['SIT Sacramento', 'sacramento']];
    const FONTS = FF.map(f => "'" + f[0] + "', cursive").concat(["italic 'Times New Roman', serif"]);
    const loaded = {};
    async function ensureFont(i) {
        const f = FF[i]; if (!f || loaded[i] || !window.FontFace) return;
        try { const ff = new FontFace(f[0], 'url(/assets/vendor/sigfonts/' + f[1] + '.woff2)'); await ff.load(); document.fonts.add(ff); loaded[i] = true; } catch (e) { loaded[i] = 'failed'; }
    }
    function typed() {
        const t = $('#smName').value.trim(); if (!t) return null;
        const fi = +$('#smFont').value; if (FF[fi] && !loaded[fi]) { ensureFont(fi).then(preview); }
        const f = FONTS[fi] || FONTS[0], ink = $('#smInk').value, slant = +$('#smSlant').value / 100;
        const italic = /^italic /.test(f), base = textCanvas(t, f.replace(/^italic /, ''), ink, 140, italic);
        const c = document.createElement('canvas'); c.width = base.width + Math.abs(slant) * base.height + 20; c.height = base.height + 20;
        const x = c.getContext('2d'); x.setTransform(1, 0, -slant, 1, slant > 0 ? slant * base.height + 10 : 10, 10); x.drawImage(base, 0, 0);
        if ($('#smLine').checked) { x.setTransform(1, 0, 0, 1, 0, 0); x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.moveTo(c.width * 0.06, c.height - 12); x.quadraticCurveTo(c.width * 0.5, c.height - 2, c.width * 0.94, c.height - 16); x.stroke(); }
        return trim(c, 8);
    }
    const current = () => mode === 'type' ? typed() : pad.export();
    function preview() {
        const c = current(), pv = $('#smPv'); if (!c) { pv.width = 10; pv.height = 10; return; }
        pv.width = c.width; pv.height = c.height; pv.getContext('2d').drawImage(c, 0, 0);
    }
    ['smName', 'smFont', 'smSlant', 'smLine'].forEach(id => $('#' + id).addEventListener('input', preview));
    $('#smPng').addEventListener('click', async () => { const c = current(); if (c) download(await canvasBlob(c, 'image/png'), 'signature.png'); });
    $('#smExam').addEventListener('click', async () => {
        const c = current(); if (!c) return; const [W, H] = $('#smSize').value.split('x').map(Number), o = document.createElement('canvas'); o.width = W; o.height = H;
        const x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); const k = Math.min(W * 0.92 / c.width, H * 0.85 / c.height); x.imageSmoothingQuality = 'high'; x.drawImage(c, (W - c.width * k) / 2, (H - c.height * k) / 2, c.width * k, c.height * k);
        const r = await encodeToRange(o, 'image/jpeg', +$('#smMin').value * 1024, +$('#smMax').value * 1024);
        download(r.blob, 'signature-' + W + 'x' + H + '.jpg'); $('#smMsg').textContent = 'Saved ' + W + ' × ' + H + ' px, ' + (r.blob.size / 1024).toFixed(1) + ' KB.';
    });
    preview();
})();
