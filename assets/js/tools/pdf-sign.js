/* Sign & Fill PDF: place signature, text, date, tick or a photo on pages,
   then write them into the PDF with pdf-lib. Everything is drawn as a PNG
   so Bengali and Hindi text keep their shape. */
(function () {
    'use strict';
    const { $, esc, download, drop, baseName, pdflib, canvasBlob } = window.SIT;
    const { openPdf, renderPage, passPrompt } = window.SIPDF;
    const { SignPad, textCanvas } = window.SISIGN;
    const stage = $('#psStage'); if (!stage) return;
    let doc = null, file = null, bytes = null, pageNo = 1, items = [], sel = null, viewCanvas = null;
    const msg = (t, c) => { const m = $('#psMsg'); m.className = c || 't-note'; m.textContent = t; };
    const pad = new SignPad($('#psPad'));
    $('#psPadClear').addEventListener('click', () => pad.clear());
    $('#psPadUndo').addEventListener('click', () => pad.undo());
    $('#psColor').addEventListener('input', e => pad.setColor(e.target.value));

    drop($('#psDrop'), async files => {
        const f = files.find(x => /\.pdf$/i.test(x.name) || x.type === 'application/pdf'); if (!f) return msg('Please choose a PDF.', 't-warn');
        try { doc = await openPdf(f, passPrompt($('#psPass'))); file = f; bytes = new Uint8Array(await f.arrayBuffer()); }
        catch (e) { return msg(e.message, 't-warn'); }
        items = []; pageNo = 1; $('#psWork').hidden = false; pad.fit(); $('#psSave').disabled = false; msg(''); show();
    });
    async function show() {
        $('#psPage').textContent = 'Page ' + pageNo + ' of ' + doc.numPages;
        $('#psPrev').disabled = pageNo <= 1; $('#psNext').disabled = pageNo >= doc.numPages;
        const page = await doc.getPage(pageNo), vp1 = page.getViewport({ scale: 1 });
        const w = Math.min(stage.parentElement.clientWidth - 2, 820), scale = w / vp1.width;
        viewCanvas = await renderPage(doc, pageNo, scale * Math.min(2, window.devicePixelRatio || 1));
        viewCanvas.style.width = '100%'; viewCanvas.style.display = 'block';
        stage.innerHTML = ''; stage.appendChild(viewCanvas); stage.style.aspectRatio = vp1.width + '/' + vp1.height;
        items.filter(i => i.page === pageNo).forEach(mount);
    }
    $('#psPrev').addEventListener('click', () => { pageNo--; show(); });
    $('#psNext').addEventListener('click', () => { pageNo++; show(); });

    /* Keep placed pictures light: a phone photo as PNG can be 20 MB. */
    function shrink(c, max) { const k = Math.min(1, max / Math.max(c.width, c.height)); if (k === 1) return c; const o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k); const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o; }
    function add(canvas, kind, wFrac) {
        if (!doc) return msg('Choose the PDF first.', 't-warn');
        canvas = shrink(canvas, kind === 'Photo' ? 1400 : 1200);
        const n = items.filter(i => i.page === pageNo).length, it = { page: pageNo, kind, url: kind === 'Photo' ? canvas.toDataURL('image/jpeg', 0.9) : canvas.toDataURL('image/png'), ar: canvas.height / canvas.width, x: 0.5 + (n % 3) * 0.04, y: 0.55 + (n % 5) * 0.08, w: wFrac || 0.28 };
        it.y = Math.min(it.y, 0.98 - it.w * it.ar * (stage.clientWidth / stage.clientHeight));
        items.push(it); mount(it); pick(it);
    }
    function mount(it) {
        const el = document.createElement('div'); el.className = 'ps-item'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', it.kind + ' on page — drag to move');
        el.innerHTML = '<img alt="" src="' + it.url + '"><span class="ps-del" title="Remove" aria-hidden="true">×</span><span class="ps-rs" aria-hidden="true"></span>';
        it.el = el; place(it); stage.appendChild(el);
        let mode = null, sx, sy, ox, oy, ow;
        el.addEventListener('pointerdown', e => {
            e.preventDefault(); pick(it); el.setPointerCapture(e.pointerId);
            mode = e.target.classList.contains('ps-rs') ? 'rs' : e.target.classList.contains('ps-del') ? 'del' : 'mv';
            if (mode === 'del') { remove(it); return; }
            sx = e.clientX; sy = e.clientY; ox = it.x; oy = it.y; ow = it.w;
        });
        el.addEventListener('pointermove', e => {
            if (!mode || mode === 'del') return; const r = stage.getBoundingClientRect();
            if (mode === 'mv') { it.x = Math.max(0, Math.min(1 - it.w, ox + (e.clientX - sx) / r.width)); it.y = Math.max(0, Math.min(0.99, oy + (e.clientY - sy) / r.height)); }
            else it.w = Math.max(0.03, Math.min(1 - it.x, ow + (e.clientX - sx) / r.width));
            place(it);
        });
        el.addEventListener('pointerup', () => { mode = null; });
        el.addEventListener('pointercancel', () => { mode = null; });
        el.addEventListener('keydown', e => {
            const s = e.shiftKey ? 0.02 : 0.005, k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
            if (k) { e.preventDefault(); it.x += k[0]; it.y += k[1]; place(it); }
            if (e.key === 'Delete' || e.key === 'Backspace') remove(it);
            if (e.key === '+' || e.key === '=') { it.w *= 1.06; place(it); } if (e.key === '-') { it.w /= 1.06; place(it); }
        });
    }
    const place = it => { Object.assign(it.el.style, { left: it.x * 100 + '%', top: it.y * 100 + '%', width: it.w * 100 + '%' }); };
    function pick(it) { sel = it; stage.querySelectorAll('.ps-item').forEach(e => e.classList.toggle('on', e === it.el)); }
    function remove(it) { items = items.filter(i => i !== it); it.el.remove(); }

    $('#psAddSig').addEventListener('click', () => { const c = pad.export(); if (!c) return msg('Draw your signature in the box first.', 't-warn'); add(c, 'Signature', 0.25); });
    $('#psSigFile').addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return; let img; try { img = await window.SIT.loadImage(f); } catch (er) { e.target.value = ''; return msg(er.message, 't-warn'); }
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
        if ($('#psClean').checked && window.SIIMG) { window.SIIMG.cleanSignature(c); makeTransparent(c); }
        add(c, 'Signature', 0.25); e.target.value = '';
    });
    function makeTransparent(c) {
        const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
        for (let i = 0; i < a.length; i += 4) { const l = (a[i] + a[i + 1] + a[i + 2]) / 3; a[i + 3] = l > 200 ? 0 : l > 140 ? Math.round((200 - l) / 60 * 255) : 255; }
        x.putImageData(d, 0, 0);
    }
    const font = () => $('#psFont').value, col = () => $('#psTxtColor').value;
    /* Handwriting fonts ship with the site; load one before drawing with it. */
    const FILES = { 'SIT Dancing Script': 'dancing-script', 'SIT Great Vibes': 'great-vibes' }, ready = {};
    async function fontReady() { const m = font().match(/'(SIT [^']+)'/); if (!m || ready[m[1]] || !window.FontFace) return; try { const f = new FontFace(m[1], 'url(/assets/vendor/sigfonts/' + FILES[m[1]] + '.woff2)'); await f.load(); document.fonts.add(f); ready[m[1]] = 1; } catch (e) {} }
    $('#psFont').addEventListener('change', fontReady);
    $('#psAddText').addEventListener('click', async () => { await fontReady(); const t = $('#psText').value.trim(); if (!t) return msg('Type the text first.', 't-warn'); add(textCanvas(t, font(), col(), 96), 'Text', Math.min(0.6, 0.02 * t.split('\n').reduce((m, l) => Math.max(m, l.length), 0) + 0.04)); });
    $('#psAddDate').addEventListener('click', async () => { await fontReady(); const d = new Date(), t = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); add(textCanvas(t, font(), col(), 96), 'Date', 0.16); });
    $('#psAddTick').addEventListener('click', () => add(textCanvas('✔', 'sans-serif', col(), 140), 'Tick', 0.04));
    $('#psAddCross').addEventListener('click', () => add(textCanvas('✘', 'sans-serif', col(), 140), 'Cross', 0.04));
    $('#psImg').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; let img; try { img = await window.SIT.loadImage(f); } catch (er) { e.target.value = ''; return msg(er.message, 't-warn'); } const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); add(c, 'Photo', 0.2); e.target.value = ''; });
    $('#psAllPages').addEventListener('click', () => {
        if (!sel) return msg('Tap an item on the page first.', 't-warn');
        for (let p = 1; p <= doc.numPages; p++) if (p !== sel.page) items.push(Object.assign({}, sel, { page: p, el: null }));
        msg('Copied to all ' + doc.numPages + ' pages.', 't-ok');
    });

    $('#psSave').addEventListener('click', async () => {
        if (!items.length) return msg('Add a signature or text first.', 't-warn');
        $('#psSave').disabled = true; msg('Saving…');
        try {
            const L = await pdflib(); const { doc: pdf } = await window.SIT.plainPdf(bytes, file && file.name, doc && doc._sitPass); const pages = pdf.getPages();
            const cache = {};
            for (const it of items) {
                const pg = pages[it.page - 1]; if (!pg) continue;
                const img = cache[it.url] || (cache[it.url] = it.url.startsWith('data:image/jpeg') ? await pdf.embedJpg(it.url) : await pdf.embedPng(it.url));
                const { width: W, height: H } = pg.getSize(), rot = pg.getRotation().angle % 360;
                const vw = rot % 180 ? H : W, vh = rot % 180 ? W : H; // what the user saw
                const w = it.w * vw, h = w * it.ar, vx = it.x * vw, vy = it.y * vh;
                let x, y, r = 0;
                if (rot === 0) { x = vx; y = H - vy - h; }
                else if (rot === 90) { x = vy; y = vx; r = 90; }
                else if (rot === 180) { x = W - vx; y = vy; r = 180; }
                else { x = W - vy; y = H - vx; r = 270; }
                pg.drawImage(img, { x, y, width: w, height: h, rotate: L.degrees(r) });
            }
            const out = await pdf.save(), name = baseName(file.name) + '-signed.pdf';
            download(new Blob([out], { type: 'application/pdf' }), name);
            msg('Saved ' + name + '. Check it before sending.', 't-ok');
        } catch (e) { msg(/encrypt/i.test(e.message) ? 'This PDF is locked against editing. Remove its password first with our PDF Password Remover, then sign it.' : 'Could not save: ' + e.message, 't-warn'); }
        $('#psSave').disabled = false;
    });
    /* Re-draw only when the width really changes (phones fire resize when the keyboard or address bar moves). */
    let lastW = stage.parentElement.clientWidth, rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const w = stage.parentElement.clientWidth; if (doc && Math.abs(w - lastW) > 30) { lastW = w; show(); } }, 250); });
})();
