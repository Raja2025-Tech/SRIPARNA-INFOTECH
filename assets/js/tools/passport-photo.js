(function () {
    'use strict';
    const { $, kb, download, drop, loadImage, canvasBlob, pdflib, event } = window.SIT;
    const { Cropper, encodeToRange } = window.SIIMG;
    const { auto, wall, onColor, cap } = window.SISEG;
    const cv = $('#ppCanvas'); if (!cv) return;
    const crop = new Cropper(cv, () => schedule());
    const SIZES = {
        in: [35, 45, 'India passport / visa'], us: [51, 51, 'US / OCI visa 2×2 in'], st: [20, 25, 'Stamp size'], pan: [25, 35, 'PAN card / small'],
        sch: [35, 45, 'Schengen / UK'], cn: [33, 48, 'China visa'], ca: [50, 70, 'Canada'], cu: [0, 0, 'Custom']
    };
    let orig = null, cut = null, method = null, timer = null;
    const msg = (t, c) => { const m = $('#ppMsg'); m.className = c || 't-note'; m.textContent = t; };
    const mm = () => { const k = $('#ppSize').value; return k === 'cu' ? [+$('#ppW').value || 35, +$('#ppH').value || 45] : SIZES[k]; };
    const px = v => Math.round(v / 25.4 * +$('#ppDpi').value);
    const bg = () => { const v = $('#ppForm').elements.bg.value; return v === 'custom' ? $('#ppBgC').value : v === 'keep' ? null : v; };
    function aspect() { const [w, h] = mm(); crop.setAspect(w, h); $('#ppGuide').style.width = (w === h ? 46 : 52) + '%'; schedule(); }
    $('#ppSize').addEventListener('input', () => { $('#ppCustom').hidden = $('#ppSize').value !== 'cu'; aspect(); });
    ['ppW', 'ppH'].forEach(id => $('#' + id).addEventListener('input', aspect));
    $('#ppZoom').addEventListener('input', e => { crop.setZoom(+e.target.value / 100); schedule(); });
    $('#ppRot').addEventListener('click', () => { crop.rotate(); if (orig) { orig = rot90(orig); cut = cut && rot90(cut); } schedule(); });
    const rot90 = s => { const c = document.createElement('canvas'); c.width = s.height; c.height = s.width; const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(s, 0, 0); return c; };

    drop($('#ppDrop'), async files => {
        const f = files.find(x => /^image\//.test(x.type)); if (!f) return msg('Please choose a photo.', 't-warn');
        try { const img = await loadImage(f); orig = cap(img, 1800); cut = null; method = null; }
        catch (e) { return msg(e.message, 't-warn'); }
        $('#ppWork').hidden = false; aspect(); await makeBg(); $('#ppZoom').value = 100; crop.zoom = 1; crop.ox = crop.oy = 0; crop.draw();
    });
    async function makeBg() {
        if (!orig) return;
        const b = bg(), want = $('#ppMethod').value;
        if (b && (!cut || method !== want)) {
            msg(want === 'auto' ? 'Finding the person in the photo… (first time takes a few seconds)' : 'Removing the plain background…');
            try { cut = want === 'auto' ? await auto(orig) : wall(orig, +$('#ppTol').value); method = want; msg('Background changed. Check the edges around hair and shoulders.', 't-ok'); }
            catch (e) { cut = wall(orig, +$('#ppTol').value); method = 'wall'; $('#ppMethod').value = 'wall'; msg('Automatic cut-out is not available on this device, so the plain-wall method was used. It works best with a photo taken against a plain wall.', 't-warn'); }
        }
        let base = b ? onColor(cut, b) : orig;
        const br = +$('#ppBr').value, ct = +$('#ppCt').value;
        if (br !== 100 || ct !== 100) {
            const c = document.createElement('canvas'); c.width = base.width; c.height = base.height; const x = c.getContext('2d');
            x.filter = 'brightness(' + br + '%) contrast(' + ct + '%)'; x.drawImage(base, 0, 0); base = c;
        }
        const keep = { z: crop.zoom, ox: crop.ox, oy: crop.oy }; crop.src = base; Object.assign(crop, { zoom: keep.z, ox: keep.ox, oy: keep.oy }); crop.draw(); schedule();
    }
    $('#ppForm').addEventListener('change', e => { if (/^(bg|ppMethod|ppTol|ppBgC)$/.test(e.target.name || e.target.id)) { if (e.target.id === 'ppTol' || e.target.id === 'ppMethod') cut = null; makeBg(); } });
    ['ppBr', 'ppCt'].forEach(id => $('#' + id).addEventListener('change', makeBg));
    ['ppDpi', 'ppNameOn', 'ppName', 'ppDate', 'ppSheet', 'ppBorder'].forEach(id => $('#' + id).addEventListener('input', schedule));
    function schedule() { clearTimeout(timer); timer = setTimeout(preview, 200); }

    /* Final single photo at exact print pixels, with optional name/date strip. */
    function single() {
        const [w, h] = mm(), W = px(w), H = px(h);
        const c = crop.render(W, H);
        if ($('#ppNameOn').checked) {
            const strip = Math.round(H * 0.17), x = c.getContext('2d');
            x.fillStyle = '#fff'; x.fillRect(0, H - strip, W, strip);
            x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle';
            const name = $('#ppName').value.trim(), date = $('#ppDate').value ? new Date($('#ppDate').value).toLocaleDateString('en-GB') : '';
            const lines = [name, date].filter(Boolean), fs = Math.round(strip / (lines.length > 1 ? 2.6 : 1.8));
            x.font = '600 ' + fs + 'px Arial, sans-serif';
            lines.forEach((l, i) => x.fillText(l, W / 2, H - strip + strip * (lines.length > 1 ? (i ? 0.72 : 0.3) : 0.5), W * 0.94));
        }
        if ($('#ppBorder').checked) { const x = c.getContext('2d'); x.strokeStyle = '#333'; x.lineWidth = Math.max(1, W / 300); x.strokeRect(0.5, 0.5, W - 1, H - 1); }
        return c;
    }
    function sheet() {
        const one = single(), dpi = +$('#ppDpi').value, kind = $('#ppSheet').value;
        const [SW, SH] = kind === 'a4' ? [210, 297] : kind === '5x7' ? [127, 178] : [102, 152];
        const gap = px(2), m = px(2);
        const fit = (W, H) => ({ W, H, cols: Math.floor((W - 2 * m + gap) / (one.width + gap)), rows: Math.floor((H - 2 * m + gap) / (one.height + gap)) });
        const a = fit(px(SW), px(SH)), b = fit(px(SH), px(SW)), L = (b.cols * b.rows > a.cols * a.rows) ? b : a;
        const c = document.createElement('canvas'); c.width = L.W; c.height = L.H; const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, L.W, L.H);
        const gw = L.cols * one.width + (L.cols - 1) * gap, gh = L.rows * one.height + (L.rows - 1) * gap, x0 = (L.W - gw) / 2, y0 = (L.H - gh) / 2;
        x.strokeStyle = '#bbb'; x.lineWidth = 1; x.setLineDash([6, 6]);
        for (let r = 0; r < L.rows; r++) for (let k = 0; k < L.cols; k++) {
            const px0 = x0 + k * (one.width + gap), py0 = y0 + r * (one.height + gap);
            x.drawImage(one, px0, py0); x.strokeRect(px0 - gap / 2, py0 - gap / 2, one.width + gap, one.height + gap);
        }
        c.count = L.cols * L.rows; c.mm = [L.W === px(SW) ? SW : SH, L.W === px(SW) ? SH : SW]; void dpi;
        return c;
    }
    let lastSheet = null;
    function preview() {
        if (!crop.src) return;
        const one = single(), [w, h] = mm(); const pv = $('#ppOne'); pv.width = one.width; pv.height = one.height; pv.getContext('2d').drawImage(one, 0, 0);
        lastSheet = sheet(); const sp = $('#ppSheetPv'); sp.width = Math.round(lastSheet.width / 4); sp.height = Math.round(lastSheet.height / 4);
        const sx = sp.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(lastSheet, 0, 0, sp.width, sp.height);
        $('#ppInfo').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + w + ' × ' + h + ' mm</b><span>' + one.width + ' × ' + one.height + ' px at ' + $('#ppDpi').value + ' DPI</span></div><div class="t-stat"><b>' + lastSheet.count + ' photos</b><span>on one ' + $('#ppSheet').selectedOptions[0].text + ' sheet</span></div></div>';
    }
    $('#ppSave').addEventListener('click', async () => {
        if (!crop.src) return; const c = single(), maxKb = +$('#ppKb').value;
        const r = maxKb ? await encodeToRange(c, 'image/jpeg', 0, maxKb * 1024) : { blob: await canvasBlob(c, 'image/jpeg', 0.95) };
        download(r.blob, 'passport-photo-' + mm()[0] + 'x' + mm()[1] + 'mm.jpg'); msg('Saved: ' + kb(r.blob.size) + '.', 't-ok'); event('passport_photo', {});
    });
    $('#ppSaveSheet').addEventListener('click', async () => { if (!lastSheet) return; download(await canvasBlob(lastSheet, 'image/jpeg', 0.95), 'passport-photos-sheet.jpg'); });
    $('#ppSavePdf').addEventListener('click', async () => {
        if (!lastSheet) return; const L = await pdflib(), pdf = await L.PDFDocument.create();
        const jpg = await pdf.embedJpg(new Uint8Array(await (await canvasBlob(lastSheet, 'image/jpeg', 0.95)).arrayBuffer()));
        const pt = v => v / 25.4 * 72, [w, h] = lastSheet.mm, p = pdf.addPage([pt(w), pt(h)]); p.drawImage(jpg, { x: 0, y: 0, width: pt(w), height: pt(h) });
        download(new Blob([await pdf.save()], { type: 'application/pdf' }), 'passport-photos-sheet.pdf');
        msg('Print the PDF at 100% / Actual size, not "Fit to page", so each photo is the right size.', 't-ok');
    });
    aspect();
})();
