(function () {
    'use strict';
    const { $, kb, download, drop, loadImage, canvasBlob, pdflib, event } = window.SIT;
    const { Cropper, encodeToRange } = window.SIIMG;
    const { auto, wall, onColor, cap } = window.SISEG;
    const cv = $('#ppCanvas'); if (!cv) return;
    const crop = new Cropper(cv, () => schedule());
    crop.free = true; // the background colour fills any space, so the face can sit anywhere
    const SIZES = {
        in: [35, 45, 'India passport / visa'], us: [51, 51, 'US / OCI visa 2×2 in'], st: [20, 25, 'Stamp size'], pan: [25, 35, 'PAN card / small'],
        sch: [35, 45, 'Schengen / UK'], cn: [33, 48, 'China visa'], ca: [50, 70, 'Canada'], cu: [0, 0, 'Custom']
    };
    let orig = null, cut = null, method = null, timer = null;
    const STRIP = 0.17; // share of the height used by the name/date strip
    const msg = (t, c) => { const m = $('#ppMsg'); m.className = c || 't-note'; m.textContent = t; };
    const mm = () => { const k = $('#ppSize').value; return k === 'cu' ? [+$('#ppW').value || 35, +$('#ppH').value || 45] : SIZES[k]; };
    const px = v => Math.round(v / 25.4 * +$('#ppDpi').value);
    const bg = () => { const v = $('#ppForm').elements.bg.value; return v === 'custom' ? $('#ppBgC').value : v === 'keep' ? null : v; };
    function aspect() { const [w, h] = mm(); crop.setAspect(w, $('#ppNameOn').checked ? h * (1 - STRIP) : h); $('#ppGuide').style.width = (w === h ? 46 : 52) + '%'; schedule(); }
    $('#ppSize').addEventListener('input', () => { $('#ppCustom').hidden = $('#ppSize').value !== 'cu'; aspect(); });
    ['ppW', 'ppH'].forEach(id => $('#' + id).addEventListener('input', aspect));
    $('#ppZoom').addEventListener('input', e => { crop.setZoom(+e.target.value / 100); schedule(); });
    $('#ppRot').addEventListener('click', () => { crop.rotate(); if (orig) { orig = rot90(orig); cut = cut && rot90(cut); } schedule(); });
    const rot90 = s => { const c = document.createElement('canvas'); c.width = s.height; c.height = s.width; const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(s, 0, 0); return c; };

    drop($('#ppDrop'), async files => {
        const f = files.find(x => /^image\//.test(x.type)); if (!f) return msg('Please choose a photo.', 't-warn');
        try { const img = await loadImage(f); orig = cap(img, 1800); cut = null; method = null; }
        catch (e) { return msg(e.message, 't-warn'); }
        $('#ppWork').hidden = false; aspect(); await makeBg(); $('#ppZoom').value = 100; crop.zoom = 1; crop.ox = crop.oy = 0;
        if (!autoFace()) crop.draw(); schedule();
    });
    /* Place the face like a studio would: top of the head near the top, chin
       on the guide line (head about 70% of the photo height), centred. Uses
       the person cut-out to find the head; the visitor can still adjust. */
    function autoFace() {
        if (!cut) return false;
        const w0 = 160, k = w0 / cut.width, h0 = Math.round(cut.height * k), c = document.createElement('canvas'); c.width = w0; c.height = h0;
        c.getContext('2d').drawImage(cut, 0, 0, w0, h0); const d = c.getContext('2d').getImageData(0, 0, w0, h0).data;
        const W = [], L = [], R = [];
        for (let y = 0; y < h0; y++) { let l = -1, r = -1, n = 0; for (let x = 0; x < w0; x++) if (d[(y * w0 + x) * 4 + 3] > 128) { n++; if (l < 0) l = x; r = x; } W.push(n); L.push(l); R.push(r); }
        const top = W.findIndex(n => n >= w0 * 0.04); if (top < 0) return false;
        let maxW = 0, minW = 1e9, neck = -1, end = h0 - 1;
        for (let y = top; y < h0; y++) {
            const n = W[y];
            if (neck < 0 && n > maxW) maxW = n;
            if (maxW && n < maxW * 0.86 && y - top > 6) { if (n < minW) { minW = n; neck = y; } }
            if ((neck >= 0 && n > minW * 1.35) || (y - top > 8 && n > maxW * 1.6 && neck < 0)) { end = y; break; }
        }
        let headW = 0, cx = 0, cnt = 0; for (let y = top; y < Math.min(end, neck >= 0 ? neck : end); y++) { if (W[y] > headW) headW = W[y]; if (L[y] >= 0) { cx += (L[y] + R[y]) / 2; cnt++; } }
        if (!headW || !cnt) return false; cx /= cnt;
        let faceH = headW * 1.38; if (neck > 0) faceH = Math.min(faceH * 1.15, Math.max(faceH * 0.8, (neck - top) * 0.9));
        const iw = crop.src.width, ih = crop.src.height, Wc = crop.c.width, Hc = crop.c.height, sc = cut.width / w0;
        const topI = top * sc, faceI = faceH * sc, cxI = cx * sc * (iw / cut.width), base = Math.max(Wc / iw, Hc / ih);
        const S = 0.70 * Hc / faceI; crop.fit = false; crop.zoom = Math.min(6, Math.max(0.2, S / base));
        const s2 = base * crop.zoom; crop.ox = (iw * s2 / 2 - cxI * s2) / Wc; crop.oy = (0.10 * Hc - Hc / 2 + ih * s2 / 2 - topI * (ih / cut.height) * s2) / Hc;
        $('#ppZoom').value = Math.round(crop.zoom * 100); crop.draw(); return true;
    }
    $('#ppAutoFit') && $('#ppAutoFit').addEventListener('click', () => { if (autoFace()) schedule(); else msg('Could not find the face automatically. Drag and zoom by hand.', 't-warn'); });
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
    ['ppDpi', 'ppName', 'ppDate', 'ppSheet', 'ppBorder'].forEach(id => $('#' + id).addEventListener('input', schedule));
    $('#ppNameOn').addEventListener('input', aspect);
    function schedule() { clearTimeout(timer); timer = setTimeout(preview, 200); }

    /* Final single photo at exact print pixels, with optional name/date strip. */
    function single() {
        const [w, h] = mm(), W = px(w), H = px(h), named = $('#ppNameOn').checked;
        let c;
        if (named) { c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(crop.render(W, H - Math.round(H * STRIP)), 0, 0); }
        else c = crop.render(W, H);
        if (named) {
            const strip = Math.round(H * STRIP), x = c.getContext('2d');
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
