/* PDF Watermark Remover page: open the PDF (asking for its password when
   needed), list what pdf-watermark-engine.js found, show a live before/after
   preview, save the cleaned PDF, and offer a pixel cleaner for watermarks that
   are part of scanned page pictures. Nothing is uploaded. */
(function () {
    'use strict';
    const { $, kb, esc, download, drop, pdflib, pdfjs, qpdf, baseName, event, canvasBlob } = window.SIT;
    const { renderPage, passPrompt } = window.SIPDF;
    const root = $('#wmTool'); if (!root) return;
    const msg = (t, cls) => { const m = $('#wmMsg'); m.className = cls || 't-note'; m.innerHTML = t || ''; };
    const PHONE = matchMedia('(pointer:coarse)').matches;
    let file = null, bytes = null, an = null, pjOrig = null, pjAfter = null, afterBytes = null, page = 1, scanPreview = null, busy = 0, timer = 0;

    /* ---------- opening ---------- */
    async function decrypt(data) {
        const m = await qpdf(); m.FS.writeFile('/in.pdf', data);
        let rc = m.run(['--decrypt', '/in.pdf', '/out.pdf']);
        if (rc === 0 || rc === 3) return m.FS.readFile('/out.pdf');
        const ask = passPrompt($('#wmPass'));
        for (let retry = false; ; retry = true) {
            const pw = await ask(retry); if (pw === null) throw new Error('This PDF needs its password to open.');
            m.FS.writeFile('/in.pdf', data);
            rc = m.run(['--password=' + pw, '--decrypt', '/in.pdf', '/out.pdf']);
            if (rc === 0 || rc === 3) return m.FS.readFile('/out.pdf');
        }
    }
    drop($('#wmDrop'), async files => {
        const f = files.find(x => /\.pdf$/i.test(x.name) || x.type === 'application/pdf');
        if (!f) return msg('Please choose a PDF file.', 't-warn');
        reset(); msg('Reading the PDF…');
        try {
            const P = await pdflib(); let data = new Uint8Array(await f.arrayBuffer()), doc;
            try { doc = await P.PDFDocument.load(data, { updateMetadata: false }); }
            catch (e) {
                if (!/encrypt/i.test(e.message || '')) throw new Error('This file could not be opened as a PDF. It may be damaged.');
                data = await decrypt(data); doc = await P.PDFDocument.load(data, { updateMetadata: false });
            }
            if (doc.isEncrypted) { data = await decrypt(data); doc = await P.PDFDocument.load(data, { updateMetadata: false }); }
            msg('Looking for the watermark on ' + doc.getPageCount() + ' page' + (doc.getPageCount() > 1 ? 's' : '') + '…');
            await new Promise(r => setTimeout(r, 30));
            an = window.SIWM.analyze(data, doc);
            file = f; bytes = data;
            const pj = await pdfjs(); pjOrig = await pj.getDocument({ data: data.slice() }).promise;
        } catch (e) { reset(); return msg(esc(e.message || 'This PDF could not be opened.'), 't-warn'); }
        $('#wmInfo').innerHTML = '<i class="fa-solid fa-file-pdf" aria-hidden="true"></i> ' + esc(f.name) + ' · ' + an.N + ' page' + (an.N > 1 ? 's' : '') + ' · ' + kb(f.size);
        page = firstPageWithMark(); list(); $('#wmFound').hidden = false; $('#wmScan').hidden = false;
        if (!an.cands.length) $('#wmScan').open = an.scannedCount > 0;
        msg(''); event('tool_pdf_watermark_open', { found: an.cands.length, scanned: an.scannedCount });
        refresh();
    });
    function reset() {
        file = bytes = an = afterBytes = scanPreview = null; pjOrig = pjAfter = null; page = 1;
        $('#wmFound').hidden = true; $('#wmScan').hidden = true; $('#wmOut').innerHTML = ''; $('#wmInfo').innerHTML = ''; $('#wmList').innerHTML = '';
        $('#wmCanvas').innerHTML = '<p class="t-note">Choose a PDF to see its pages here.</p>'; $('#wmPage').textContent = '–';
        $('#wmPrev').disabled = $('#wmNext').disabled = true; $('#wmGo').disabled = true;
    }
    function firstPageWithMark() {
        const on = an.cands.filter(c => c.on); let p = Infinity;
        on.forEach(c => c.occ.forEach(o => { if (o.page < p) p = o.page; }));
        return p === Infinity ? 1 : p + 1;
    }

    /* ---------- the list ---------- */
    const ICON = { text: 'fa-solid fa-font', mark: 'fa-solid fa-stamp', image: 'fa-solid fa-image', shape: 'fa-solid fa-shapes', annot: 'fa-solid fa-note-sticky', typed: 'fa-solid fa-i-cursor' };
    function list() {
        const box = $('#wmList'), note = $('#wmFoundNote');
        if (!an.cands.length) {
            box.innerHTML = '';
            note.innerHTML = an.scannedCount ? '<strong>This PDF is made of scanned pages</strong> (' + an.scannedCount + ' of ' + an.N + '), so the watermark is part of each page photo. Try <strong>Clean scanned pages</strong> below for a light grey watermark.'
                : 'No watermark was found as a separate object. If you can see one, type a word of it below and press Find. If it is inside a picture, try <strong>Clean scanned pages</strong> below.';
        } else {
            note.innerHTML = 'Ticked items are removed. Untick anything that belongs to your document, such as your own letterhead or logo. Check the preview before you save.' +
                (an.scannedCount ? ' <strong>' + an.scannedCount + ' page' + (an.scannedCount > 1 ? 's are' : ' is') + ' scanned</strong>: a watermark inside those page photos needs Clean scanned pages below.' : '');
            box.innerHTML = an.cands.map(c => '<label class="wm-item' + (c.strong ? ' strong' : '') + '"><input type="checkbox" data-id="' + c.id + '"' + (c.on ? ' checked' : '') + '>' +
                '<span class="wm-txt"><b><i class="' + (ICON[c.kind] || 'fa-solid fa-droplet') + '" aria-hidden="true"></i> ' + esc(c.title) + '</b>' +
                '<small>' + esc(c.why.join(' · ')) + (c.why.some(w => /page/.test(w)) ? '' : ' · on ' + (c.pages === an.N && an.N > 1 ? 'every page' : c.pages + ' of ' + an.N + ' page' + (an.N > 1 ? 's' : ''))) + '</small></span>' +
                '<span class="t-badge ' + (c.strong ? 'vio' : 'warn') + '">' + (c.strong ? 'Watermark' : 'Check') + '</span></label>').join('');
            box.querySelectorAll('input').forEach(i => i.addEventListener('change', () => { const c = an.cands.find(x => x.id === i.dataset.id); c.on = i.checked; scanPreview = null; refresh(); }));
        }
        $('#wmGo').disabled = !an.cands.some(c => c.on);
    }
    $('#wmFind').addEventListener('click', find);
    $('#wmText').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); find(); } });
    function find() {
        if (!an) return msg('Choose a PDF first.', 't-warn');
        const q = $('#wmText').value.trim(); if (q.replace(/\s/g, '').length < 2) return msg('Type at least two letters of the watermark.', 't-warn');
        const c = window.SIWM.findText(an, q);
        if (!c) return msg('"' + esc(q) + '" was not found as text in this PDF. It may be part of a picture — try Clean scanned pages below.', 't-warn');
        an.cands.unshift(c); list(); scanPreview = null;
        page = c.occ[0].page + 1;
        msg('Found "' + esc(q) + '" on ' + c.pages + ' page' + (c.pages > 1 ? 's' : '') + ' and ticked it. Check the preview.', 't-ok');
        $('#wmText').value = ''; refresh();
    }

    /* ---------- preview ---------- */
    const chosen = () => new Set(an.cands.filter(c => c.on).map(c => c.id));
    function refresh() {
        clearTimeout(timer); $('#wmGo').disabled = !an || !an.cands.some(c => c.on);
        timer = setTimeout(async () => {
            const my = ++busy;
            try {
                const ids = chosen();
                if (ids.size) {
                    const out = await window.SIWM.apply(bytes, an, ids); if (my !== busy) return;
                    afterBytes = out; const pj = await pdfjs(); pjAfter = await pj.getDocument({ data: out.slice() }).promise;
                } else { afterBytes = null; pjAfter = pjOrig; }
                if (my === busy) draw();
            } catch (e) { msg('The preview could not be made: ' + esc(e.message), 't-warn'); }
        }, 250);
    }
    const view = () => (root.querySelector('input[name="wmView"]:checked') || {}).value || 'after';
    root.querySelectorAll('input[name="wmView"]').forEach(r => r.addEventListener('change', draw));
    $('#wmPrev').addEventListener('click', () => { if (page > 1) { page--; scanPreview = null; draw(); } });
    $('#wmNext').addEventListener('click', () => { if (an && page < an.N) { page++; scanPreview = null; draw(); } });
    async function draw() {
        if (!pjOrig) return;
        const box = $('#wmCanvas'), w = Math.max(240, Math.min(box.clientWidth - 24, 900));
        const src = view() === 'before' ? pjOrig : (pjAfter || pjOrig);
        const pg = await src.getPage(page), v = pg.getViewport({ scale: 1 }), dpr = Math.min(window.devicePixelRatio || 1, 2);
        let c;
        if (view() === 'after' && scanPreview && scanPreview.page === page) c = scanPreview.canvas;
        else c = await renderPage(src, page, (w / v.width) * dpr);
        c.style.width = '100%'; c.style.maxWidth = Math.round(c.width / dpr) + 'px';
        box.innerHTML = ''; box.appendChild(c);
        $('#wmPage').textContent = 'Page ' + page + ' of ' + an.N + (an.scanned[page - 1] ? ' · scanned' : '');
        $('#wmPrev').disabled = page <= 1; $('#wmNext').disabled = page >= an.N;
    }
    let rw = window.innerWidth;
    window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - rw) > 40) { rw = window.innerWidth; clearTimeout(timer); timer = setTimeout(draw, 300); } });

    /* ---------- save ---------- */
    $('#wmGo').addEventListener('click', async () => {
        if (!an) return;
        const ids = chosen(); if (!ids.size) return msg('Tick at least one item to remove.', 't-warn');
        const btn = $('#wmGo'); btn.disabled = true; msg('Removing…');
        try {
            const out = await window.SIWM.apply(bytes, an, ids);
            const items = an.cands.filter(c => c.on), pages = new Set(); items.forEach(c => c.occ.forEach(o => pages.add(o.page)));
            const name = baseName(file.name) + '-no-watermark.pdf', blob = new Blob([out], { type: 'application/pdf' });
            result(blob, name, '<div class="t-stat hl"><b>' + items.length + '</b><span>watermark item' + (items.length > 1 ? 's' : '') + ' removed</span></div><div class="t-stat"><b>' + pages.size + '</b><span>page' + (pages.size > 1 ? 's' : '') + ' cleaned</span></div><div class="t-stat"><b>' + kb(blob.size) + '</b><span>new file</span></div>');
            msg('Done. Text, tables and pictures are kept exactly as they were, and the text can still be selected and searched.', 't-ok');
            event('tool_pdf_watermark', { items: items.length, pages: pages.size });
        } catch (e) { msg('This PDF could not be saved: ' + esc(e.message), 't-warn'); }
        btn.disabled = false;
    });
    function result(blob, name, stats) {
        const out = $('#wmOut'); out.innerHTML = '<div class="t-stats">' + stats + '</div>';
        const a = document.createElement('button'); a.type = 'button'; a.className = 't-btn primary'; a.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Download PDF';
        a.addEventListener('click', () => download(blob, name)); out.appendChild(a);
        download(blob, name);
    }

    /* ---------- scanned pages: whiten light marks ---------- */
    $('#wmStr').addEventListener('input', e => { $('#wmStrV').textContent = e.target.value; scanPreview = null; });
    $('#wmInk').addEventListener('change', () => { scanPreview = null; });
    function clean(c) {
        const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
        const T = +$('#wmStr').value / 100 * 255, ink = $('#wmInk').checked, soft = 22;
        for (let i = 0; i < a.length; i += 4) {
            const r = a[i], g = a[i + 1], b = a[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
            if (ink && mx - mn > 46 && (mx - mn) / (mx || 1) > 0.28) continue; // coloured ink stays
            const y = r * 0.299 + g * 0.587 + b * 0.114;
            if (y >= T) { a[i] = a[i + 1] = a[i + 2] = 255; }
            else if (y > T - soft) { const k = (y - (T - soft)) / soft; a[i] = r + (255 - r) * k; a[i + 1] = g + (255 - g) * k; a[i + 2] = b + (255 - b) * k; }
        }
        x.putImageData(d, 0, 0); return c;
    }
    async function source() { if (afterBytes) { const pj = await pdfjs(); return pj.getDocument({ data: afterBytes.slice() }).promise; } return pjOrig; }
    $('#wmScanPrev').addEventListener('click', async () => {
        if (!pjOrig) return msg('Choose a PDF first.', 't-warn');
        msg('Cleaning page ' + page + '…');
        try {
            const src = await source(), box = $('#wmCanvas'), pg = await src.getPage(page), v = pg.getViewport({ scale: 1 });
            const dpr = Math.min(window.devicePixelRatio || 1, 2), scale = Math.max((Math.min(box.clientWidth - 24, 900) / v.width) * dpr, 1.5);
            scanPreview = { page, canvas: clean(await renderPage(src, page, scale)) };
            $('#wmVa').checked = true; await draw();
            msg('This is page ' + page + ' after cleaning. Move the slider if the watermark still shows or the text looks thin, then preview again.', 't-ok');
        } catch (e) { msg('This page could not be cleaned: ' + esc(e.message), 't-warn'); }
    });
    $('#wmScanGo').addEventListener('click', async () => {
        if (!pjOrig) return msg('Choose a PDF first.', 't-warn');
        const btn = $('#wmScanGo'); btn.disabled = true;
        try {
            const P = await pdflib(), src = await source(), out = await P.PDFDocument.create(), dpi = +$('#wmDpi').value;
            for (let p = 1; p <= src.numPages; p++) {
                msg('Cleaning page ' + p + ' of ' + src.numPages + '…');
                const pg = await src.getPage(p), v = pg.getViewport({ scale: 1 });
                let c; try { c = await renderPage(src, p, dpi / 72); } catch (e) { c = await renderPage(src, p, 150 / 72); }
                clean(c);
                const blob = await canvasBlob(c, 'image/jpeg', 0.86), img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
                out.addPage([v.width, v.height]).drawImage(img, { x: 0, y: 0, width: v.width, height: v.height });
                c.width = c.height = 0;
                if (PHONE) await new Promise(r => setTimeout(r, 0));
            }
            const data = await out.save(), blob = new Blob([data], { type: 'application/pdf' }), name = baseName(file.name) + '-cleaned.pdf';
            result(blob, name, '<div class="t-stat hl"><b>' + src.numPages + '</b><span>page' + (src.numPages > 1 ? 's' : '') + ' cleaned</span></div><div class="t-stat"><b>' + dpi + ' DPI</b><span>quality</span></div><div class="t-stat"><b>' + kb(blob.size) + '</b><span>new file</span></div>');
            msg('Done. Light marks were whitened on every page. The pages are now pictures, so the text can no longer be selected.', 't-ok');
            event('tool_pdf_watermark_scan', { pages: src.numPages, dpi });
        } catch (e) { msg('The pages could not be cleaned: ' + esc(e.message), 't-warn'); }
        btn.disabled = false;
    });
})();
