/* PDF Watermark Remover page: open the PDF (asking for its password when
   needed), list what pdf-watermark-engine.js found, show a live before/after
   preview, save the cleaned PDF, and offer a pixel cleaner for watermarks that
   are part of scanned page pictures. Nothing is uploaded. */
(function () {
    'use strict';
    const { $, kb, esc, download, drop, pdflib, pdfjs, qpdf, baseName, event, canvasBlob, zip } = window.SIT;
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
        if (an.scannedCount) { msg('Checking the scanned pages…'); await classify(); }
        const docs = an.scanned.filter((s, i) => s && an.kind[i] === 'doc').length;
        page = firstPageWithMark(); list(); $('#wmFound').hidden = false;
        // the light-mark cleaner only helps white-paper documents; never offer it for photo pages
        $('#wmScan').hidden = an.scannedCount > 0 && docs === 0;
        if (!an.cands.length) $('#wmScan').open = docs > 0;
        msg(''); event('tool_pdf_watermark_open', { found: an.cands.length, scanned: an.scannedCount });
        refresh(); coverReset(true);
    });
    function reset() {
        file = bytes = an = afterBytes = scanPreview = null; $('#wmMsg').innerHTML = ''; pjOrig = pjAfter = null; page = 1;
        $('#wmFound').hidden = true; $('#wmScan').hidden = true; $('#wmOut').innerHTML = ''; $('#wmInfo').innerHTML = ''; $('#wmList').innerHTML = '';
        $('#wmCanvas').innerHTML = '<p class="t-note">Choose a PDF to see its pages here.</p>'; $('#wmPage').textContent = '–';
        $('#wmPrev').disabled = $('#wmNext').disabled = true; $('#wmGo').disabled = true;
        coverReset(false);
    }
    /* Is each scanned page a document on white paper, or a colour photo?
       Looks at a small copy of every scanned page. */
    async function classify() {
        an.kind = new Array(an.N).fill('');
        for (let p = 1; p <= an.N; p++) {
            if (!an.scanned[p - 1]) continue;
            const pg = await pjOrig.getPage(p), v = pg.getViewport({ scale: 1 });
            const c = await renderPage(pjOrig, p, 160 / Math.max(v.width, v.height));
            const a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            let white = 0, colour = 0, n = 0;
            for (let i = 0; i < a.length; i += 8) {
                const r = a[i], g = a[i + 1], b = a[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
                if (mx > 205 && mx - mn < 30) white++; else if (mx - mn > 45) colour++;
                n++;
            }
            an.kind[p - 1] = white / n > 0.45 && colour / n < 0.3 ? 'doc' : 'photo';
            c.width = c.height = 0;
        }
    }
    function firstPageWithMark() {
        const on = an.cands.filter(c => c.on); let p = Infinity;
        on.forEach(c => c.occ.forEach(o => { if (o.page < p) p = o.page; }));
        return p === Infinity ? 1 : p + 1;
    }

    /* ---------- the list ---------- */
    const PHOTO_NOTE = '<strong>These pages are colour photos.</strong> A logo, name or mark inside a photo is part of the picture itself, so it cannot be removed automatically, and no new file that looks the same is made. For your own photos you can cover it by hand below: pick the colour next to it and paint over it.' +
        '<br><span lang="bn">এই পাতাগুলো রঙিন ছবি। ছবির ভেতরের লোগো বা লেখা ছবিরই অংশ, তাই নিজে থেকে মোছা যায় না। নিজের ছবি হলে নিচে পাশের রং তুলে হাতে ঢেকে দিতে পারেন।</span>';
    const ICON = { text: 'fa-solid fa-font', mark: 'fa-solid fa-stamp', image: 'fa-solid fa-image', shape: 'fa-solid fa-shapes', annot: 'fa-solid fa-note-sticky', typed: 'fa-solid fa-i-cursor' };
    function list() {
        const box = $('#wmList'), note = $('#wmFoundNote');
        if (!an.cands.length) {
            box.innerHTML = '';
            const photos = an.kind ? an.kind.filter(k => k === 'photo').length : 0, docs = an.scannedCount - photos;
            if (an.scannedCount && !docs) note.innerHTML = PHOTO_NOTE;
            else if (an.scannedCount) note.innerHTML = '<strong>This PDF is made of scanned pages</strong> (' + an.scannedCount + ' of ' + an.N + '), so the watermark is part of each page picture. For a light grey watermark on white paper, try <strong>Clean scanned pages</strong> below.' + (photos ? ' ' + photos + ' page' + (photos > 1 ? 's are colour photos and are' : ' is a colour photo and is') + ' left as they are.' : '');
            else note.innerHTML = 'No watermark was found as a separate object. If you can see one, type a word of it below and press Find. If it is inside a picture, try <strong>Clean scanned pages</strong> below.';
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
        let changed = 0;
        for (let i = 0; i < a.length; i += 4) {
            const r = a[i], g = a[i + 1], b = a[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
            if (ink && mx - mn > 46 && (mx - mn) / (mx || 1) > 0.28) continue; // coloured ink stays
            const y = r * 0.299 + g * 0.587 + b * 0.114;
            // paper that is already white is not a change
            if (y >= T) { if (mn < 235) changed++; a[i] = a[i + 1] = a[i + 2] = 255; }
            else if (y > T - soft) { const k = (y - (T - soft)) / soft; a[i] = r + (255 - r) * k; a[i + 1] = g + (255 - g) * k; a[i + 2] = b + (255 - b) * k; changed++; }
        }
        x.putImageData(d, 0, 0); c.changed = changed / (a.length / 4); return c;
    }
    const VISIBLE = 0.004; // under 0.4 % of a page: nothing anyone would notice
    /* Pixels per PDF point for a page: the scan's own resolution when we know it, otherwise the chosen DPI. */
    function scaleFor(p, v) {
        const want = +$('#wmDpi').value, px = an.scanPx && an.scanPx[p - 1];
        if (!want) return px ? Math.min(px.w / v.width, 300 / 72) : 200 / 72;
        return px ? Math.min(want / 72, px.w / v.width * 1.05) : want / 72; // never blow a scan up past its own pixels
    }
    async function source() { if (afterBytes) { const pj = await pdfjs(); return pj.getDocument({ data: afterBytes.slice() }).promise; } return pjOrig; }
    $('#wmScanPrev').addEventListener('click', async () => {
        if (!pjOrig) return msg('Choose a PDF first.', 't-warn');
        msg('Cleaning page ' + page + '…');
        try {
            const src = await source(), box = $('#wmCanvas'), pg = await src.getPage(page), v = pg.getViewport({ scale: 1 });
            const dpr = Math.min(window.devicePixelRatio || 1, 2), scale = Math.max((Math.min(box.clientWidth - 24, 900) / v.width) * dpr, 1.5);
            if (an.kind && an.kind[page - 1] === 'photo') { scanPreview = null; return msg('Page ' + page + ' is a colour photo, so it is left as it is. A logo or mark inside a photo cannot be removed here.', 't-warn'); }
            const c = clean(await renderPage(src, page, scale));
            if (c.changed < VISIBLE) { scanPreview = null; await draw(); return msg('No change was possible on page ' + page + ': nothing on it is light enough to whiten. Move the slider to the left and try again, or the watermark is too dark for this cleaner.', 't-warn'); }
            scanPreview = { page, canvas: c };
            $('#wmVa').checked = true; await draw();
            msg('This is page ' + page + ' after cleaning. Move the slider if the watermark still shows or the text looks thin, then preview again.', 't-ok');
        } catch (e) { msg('This page could not be cleaned: ' + esc(e.message), 't-warn'); }
    });
    $('#wmScanGo').addEventListener('click', async () => {
        if (!pjOrig) return msg('Choose a PDF first.', 't-warn');
        const btn = $('#wmScanGo'); btn.disabled = true;
        $('#wmOut').innerHTML = '';
        try {
            const P = await pdflib(), srcBytes = afterBytes || bytes, src = await source(), lib = await P.PDFDocument.load(srcBytes, { updateMetadata: false });
            const out = await P.PDFDocument.create();
            let cleaned = 0, photos = 0;
            for (let p = 1; p <= src.numPages; p++) {
                msg('Checking page ' + p + ' of ' + src.numPages + '…');
                if (an.kind && an.kind[p - 1] === 'photo') { photos++; const [cp] = await out.copyPages(lib, [p - 1]); out.addPage(cp); continue; }
                const pg = await src.getPage(p), v = pg.getViewport({ scale: 1 });
                let c; try { c = await renderPage(src, p, scaleFor(p, v)); } catch (e) { c = await renderPage(src, p, 150 / 72); }
                clean(c);
                if (c.changed < VISIBLE) { const [cp] = await out.copyPages(lib, [p - 1]); out.addPage(cp); c.width = c.height = 0; continue; }
                const blob = await canvasBlob(c, 'image/jpeg', 0.8), img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
                out.addPage([v.width, v.height]).drawImage(img, { x: 0, y: 0, width: v.width, height: v.height });
                cleaned++; c.width = c.height = 0;
                if (PHONE) await new Promise(r => setTimeout(r, 0));
            }
            if (!cleaned) {
                msg(photos === src.numPages ? PHOTO_NOTE : 'No change was possible: nothing on these pages was light enough to whiten, so no new file was made. If you can still see a watermark, it is too dark or too colourful for this cleaner.' + '<br><span lang="bn">কিছু বদলানো যায়নি, তাই নতুন ফাইল বানানো হয়নি।</span>', 't-warn');
                event('tool_pdf_watermark_scan', { pages: 0 });
            } else {
                const data = await out.save({ useObjectStreams: true }), blob = new Blob([data], { type: 'application/pdf' }), name = baseName(file.name) + '-cleaned.pdf';
                result(blob, name, '<div class="t-stat hl"><b>' + cleaned + '</b><span>page' + (cleaned > 1 ? 's' : '') + ' cleaned</span></div><div class="t-stat"><b>' + (src.numPages - cleaned) + '</b><span>left as they were</span></div><div class="t-stat"><b>' + kb(blob.size) + '</b><span>new file (was ' + kb(srcBytes.length) + ')</span></div>');
                const big = blob.size > srcBytes.length * 1.6 && blob.size - srcBytes.length > 300 * 1024;
                msg('Done. Light marks were whitened on ' + cleaned + ' page' + (cleaned > 1 ? 's' : '') + '; cleaned pages are now pictures, so their text can no longer be selected.' + (src.numPages - cleaned ? ' The other pages were kept exactly as they were.' : '') + (big ? ' The new file is bigger than the original; choose 150 DPI for a smaller one.' : ''), 't-ok');
                event('tool_pdf_watermark_scan', { pages: cleaned });
            }
        } catch (e) { msg('The pages could not be cleaned: ' + esc(e.message), 't-warn'); }
        btn.disabled = false;
    });

    /* ---------- cover a mark by hand ----------
       Ops are kept in page fractions (0..1), so the same strokes can be
       replayed at screen size while editing and at the scan's own resolution
       when saving. "Same place on every page" ops apply to all pages. */
    const ed = $('#wmEd'), edWrap = $('#wmEdWrap');
    let edPage = 1, edBase = null, edCanvas = null, edZoom = 1, pageOps = {}, allOps = [], hist = [], redo = [], edBusy = false;
    const edTool = () => (document.querySelector('input[name="wmTool"]:checked') || {}).value || 'brush';
    const edFill = () => (document.querySelector('input[name="wmFill"]:checked') || {}).value || 'color';
    const cmsg = (t, cls) => { const m = $('#wmCoverMsg'); m.className = cls || 't-note'; m.innerHTML = t || ''; };
    const opsFor = p => allOps.concat(pageOps[p] || []);
    const hasOps = () => allOps.length || Object.keys(pageOps).some(k => pageOps[k].length);
    function coverReset(show) {
        $('#wmCover').hidden = !show; pageOps = {}; allOps = []; hist = []; redo = []; edBase = edCanvas = null; edZoom = 1;
        $('#wmCoverOut').innerHTML = ''; cmsg(''); $('#wmAll').checked = false; btnState();
        if (show) { edPage = page; edLoad(); }
    }
    function btnState() {
        $('#wmUndo').disabled = !hist.length; $('#wmRedo').disabled = !redo.length; $('#wmCoverGo').disabled = !pjOrig || ($('#wmFmt').value === 'pdf' && !hasOps());
        $('#wmZv').textContent = Math.round(edZoom * 100) + '%';
        if (an) { $('#wmEPage').textContent = 'Page ' + edPage + ' of ' + an.N; $('#wmEPrev').disabled = edPage <= 1; $('#wmENext').disabled = edPage >= an.N; }
    }
    async function edSource() { if (afterBytes) { if (!pjAfter) { const pj = await pdfjs(); pjAfter = await pj.getDocument({ data: afterBytes.slice() }).promise; } return pjAfter; } return pjOrig; }
    async function edLoad() {
        if (!pjOrig) return;
        const src = await edSource(), pg = await src.getPage(edPage), v = pg.getViewport({ scale: 1 });
        const long = PHONE ? 1100 : 1500, px = an.scanPx && an.scanPx[edPage - 1];
        let sc = long / Math.max(v.width, v.height); if (px) sc = Math.min(sc, px.w / v.width); // no point editing above the scan's own pixels
        edBase = await renderPage(src, edPage, sc);
        await edRender(); btnState();
    }
    async function edRender() {
        edCanvas = document.createElement('canvas'); edCanvas.width = edBase.width; edCanvas.height = edBase.height;
        edCanvas.getContext('2d').drawImage(edBase, 0, 0);
        for (const op of opsFor(edPage)) applyOp(edCanvas, op);
        edShow();
    }
    function edShow(extra) {
        ed.width = edCanvas.width; ed.height = edCanvas.height;
        const x = ed.getContext('2d'); x.drawImage(edCanvas, 0, 0); if (extra) extra(x);
        const fitW = Math.max(200, edWrap.clientWidth - 18);
        ed.style.width = Math.round(Math.min(fitW, ed.width) * edZoom) + 'px'; ed.style.height = 'auto';
    }
    function shapePath(x, op, W, H) {
        x.lineCap = x.lineJoin = 'round';
        if (op.shape === 'rect') { x.fillRect(op.x * W, op.y * H, op.w * W, op.h * H); return; }
        x.lineWidth = Math.max(1, op.size * W);
        const p = op.pts; x.beginPath(); x.moveTo(p[0][0] * W, p[0][1] * H);
        if (p.length === 1) x.lineTo(p[0][0] * W + 0.01, p[0][1] * H); else for (let i = 1; i < p.length; i++) x.lineTo(p[i][0] * W, p[i][1] * H);
        x.stroke();
    }
    function applyOp(c, op) {
        const W = c.width, H = c.height, x = c.getContext('2d');
        if (op.fill === 'color') { x.save(); x.fillStyle = x.strokeStyle = op.color; shapePath(x, op, W, H); x.restore(); return; }
        // blend: fill the shape from its surroundings
        const m = document.createElement('canvas'); m.width = W; m.height = H;
        const mx = m.getContext('2d'); mx.fillStyle = mx.strokeStyle = '#fff'; shapePath(mx, op, W, H);
        const a = mx.getImageData(0, 0, W, H).data, mask = new Uint8Array(W * H);
        for (let i = 0; i < mask.length; i++) mask[i] = a[i * 4 + 3] > 20 ? 1 : 0;
        for (let k = 0; k < 2; k++) { const g = mask.slice(); for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) { const i = y * W + xx; if (!g[i] && (g[i - 1] || g[i + 1] || g[i - W] || g[i + W])) mask[i] = 1; } }
        window.SIINPAINT.inpaint(c, mask, { fine: 3 });
        m.width = m.height = 0;
    }
    async function addOp(op) {
        const scope = $('#wmAll').checked ? 'all' : edPage;
        (scope === 'all' ? allOps : (pageOps[edPage] = pageOps[edPage] || [])).push(op);
        hist.push({ scope, op }); redo = [];
        if (op.fill === 'blend') { cmsg('Filling from the surroundings…'); await new Promise(r => setTimeout(r, 20)); }
        applyOp(edCanvas, op); edShow(); btnState();
        cmsg(scope === 'all' ? 'Added on every page. Check other pages with the arrows before you save.' : '');
    }
    $('#wmUndo').addEventListener('click', async () => {
        const h = hist.pop(); if (!h) return; const list = h.scope === 'all' ? allOps : pageOps[h.scope]; list.splice(list.lastIndexOf(h.op), 1);
        redo.push(h); if (h.scope !== 'all' && h.scope !== edPage) { edPage = h.scope; await edLoad(); } else await edRender(); btnState();
    });
    $('#wmRedo').addEventListener('click', async () => {
        const h = redo.pop(); if (!h) return; (h.scope === 'all' ? allOps : (pageOps[h.scope] = pageOps[h.scope] || [])).push(h.op);
        hist.push(h); if (h.scope !== 'all' && h.scope !== edPage) { edPage = h.scope; await edLoad(); } else await edRender(); btnState();
    });
    $('#wmZIn').addEventListener('click', () => { edZoom = Math.min(4, edZoom * 1.5); edShow(); btnState(); });
    $('#wmZOut').addEventListener('click', () => { edZoom = Math.max(1, edZoom / 1.5); edShow(); btnState(); });
    $('#wmEPrev').addEventListener('click', () => { if (edPage > 1) { edPage--; edLoad(); } });
    $('#wmENext').addEventListener('click', () => { if (an && edPage < an.N) { edPage++; edLoad(); } });
    $('#wmSize').addEventListener('input', e => { $('#wmSizeV').textContent = e.target.value; });
    /* Ticking "Same place on every page" after drawing used to change only the next cover, so the
       box already drawn stayed on one page. Now ticking moves this page's covers to every page. */
    $('#wmAll').addEventListener('change', async () => {
        if (!$('#wmAll').checked) { cmsg(allOps.length ? 'New covers will go on this page only. Covers already set for every page stay there; use Undo to take them off.' : ''); return; }
        const mine = pageOps[edPage] || [];
        if (mine.length) {
            mine.forEach(op => { allOps.push(op); hist.forEach(h => { if (h.op === op) h.scope = 'all'; }); });
            pageOps[edPage] = [];
            cmsg('Your ' + mine.length + ' cover' + (mine.length > 1 ? 's' : '') + ' on this page now ' + (mine.length > 1 ? 'go' : 'goes') + ' on every page, in the same place. Use the arrows to check other pages.', 't-ok');
        } else cmsg('What you draw now goes on every page, in the same place.');
        btnState();
    });
    const fmtUi = () => { const f = $('#wmFmt').value; $('#wmScopeW').hidden = f === 'pdf'; $('#wmCoverGoT').textContent = f === 'pdf' ? 'Save PDF' : f === 'jpg' ? 'Save JPG' : 'Save PNG'; btnState(); };
    $('#wmFmt').addEventListener('change', fmtUi);
    document.querySelectorAll('input[name="wmTool"]').forEach(r => r.addEventListener('change', () => { edWrap.classList.toggle('move', edTool() === 'move'); edWrap.classList.toggle('pick', edTool() === 'pick'); }));
    const edAt = e => { const r = ed.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
    let drag = null, lastTool = 'brush';
    ed.addEventListener('pointerdown', e => {
        if (!edCanvas || edBusy) return; const t = edTool(); if (t === 'move') return;
        const [fx, fy] = edAt(e);
        if (t === 'pick') {
            const W = edCanvas.width, H = edCanvas.height, cx = Math.round(fx * (W - 1)), cy = Math.round(fy * (H - 1));
            const d = edCanvas.getContext('2d').getImageData(Math.max(0, cx - 2), Math.max(0, cy - 2), 5, 5).data; let r = 0, g = 0, b = 0, n = 0;
            for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
            const hex = '#' + [r, g, b].map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('');
            $('#wmColor').value = hex; $('#wmFColor').checked = true;
            const back = lastTool === 'box' ? $('#wmTBox') : $('#wmTBrush'); back.checked = true; back.dispatchEvent(new Event('change'));
            cmsg('Colour picked. Now paint or draw a box over the mark.', 't-ok'); return;
        }
        lastTool = t; ed.setPointerCapture(e.pointerId); e.preventDefault();
        const size = +$('#wmSize').value / Math.max(200, Math.min(edWrap.clientWidth - 18, ed.width)) / edZoom; // brush size is in screen pixels
        drag = { tool: t, start: [fx, fy], pts: [[fx, fy]], size };
        drawPreview();
    });
    ed.addEventListener('pointermove', e => { if (!drag) return; const p = edAt(e); if (drag.tool === 'brush') drag.pts.push(p); else drag.end = p; drawPreview(); });
    const finish = async () => {
        if (!drag) return; const d = drag; drag = null;
        const base = { fill: edFill(), color: $('#wmColor').value };
        if (d.tool === 'box') { const e2 = d.end || d.start, x0 = Math.min(d.start[0], e2[0]), y0 = Math.min(d.start[1], e2[1]), w = Math.abs(e2[0] - d.start[0]), h = Math.abs(e2[1] - d.start[1]);
            if (w < 0.003 || h < 0.003) { edShow(); return; } await addOp(Object.assign(base, { shape: 'rect', x: x0, y: y0, w, h })); }
        else await addOp(Object.assign(base, { shape: 'line', size: d.size, pts: d.pts }));
    };
    ed.addEventListener('pointerup', finish); ed.addEventListener('pointercancel', () => { drag = null; edShow(); });
    function drawPreview() {
        edShow(x => {
            const W = ed.width, H = ed.height, blend = edFill() === 'blend';
            x.save(); x.globalAlpha = blend ? 0.45 : 1; x.fillStyle = x.strokeStyle = blend ? '#ff2a6d' : $('#wmColor').value;
            if (drag.tool === 'box') { const e2 = drag.end || drag.start; shapePath(x, { shape: 'rect', x: Math.min(drag.start[0], e2[0]), y: Math.min(drag.start[1], e2[1]), w: Math.abs(e2[0] - drag.start[0]), h: Math.abs(e2[1] - drag.start[1]) }, W, H);
                x.globalAlpha = 1; x.lineWidth = 2; x.strokeStyle = '#0066ff'; x.setLineDash([6, 4]); x.strokeRect(Math.min(drag.start[0], e2[0]) * W, Math.min(drag.start[1], e2[1]) * H, Math.abs(e2[0] - drag.start[0]) * W, Math.abs(e2[1] - drag.start[1]) * H); }
            else shapePath(x, { shape: 'line', size: drag.size, pts: drag.pts }, W, H);
            x.restore();
        });
    }
    /* one page at the scan's own resolution (200 DPI for text pages), with its covers */
    async function pageCanvas(src, p) {
        const pg = await src.getPage(p), v = pg.getViewport({ scale: 1 }), px = an.scanPx && an.scanPx[p - 1];
        const c = await renderPage(src, p, px ? Math.min(px.w / v.width, 300 / 72) : 200 / 72);
        for (const op of opsFor(p)) applyOp(c, op);
        return { c, v };
    }
    async function saveImages(fmt) {
        const src = await edSource(), type = fmt === 'png' ? 'image/png' : 'image/jpeg', ext = fmt === 'png' ? 'png' : 'jpg';
        const pages = $('#wmScope').value === 'one' ? [edPage] : Array.from({ length: src.numPages }, (_, i) => i + 1);
        const files = [], base = baseName(file.name);
        for (const p of pages) {
            cmsg('Making page ' + p + (pages.length > 1 ? ' (' + (files.length + 1) + ' of ' + pages.length + ')' : '') + '…'); await new Promise(r => setTimeout(r, 0));
            const { c } = await pageCanvas(src, p);
            files.push({ name: base + '-page-' + String(p).padStart(2, '0') + '.' + ext, blob: await canvasBlob(c, type, 0.88), w: c.width, h: c.height });
            c.width = c.height = 0;
        }
        const out = files.length === 1 ? files[0] : { name: base + '-pages-' + ext + '.zip', blob: await zip(files.map(f => ({ name: f.name, blob: f.blob }))) };
        const box = $('#wmCoverOut'); box.innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + files.length + '</b><span>' + ext.toUpperCase() + ' picture' + (files.length > 1 ? 's' : '') + (files.length > 1 ? ' in a ZIP' : '') + '</span></div><div class="t-stat"><b>' + files[0].w + ' × ' + files[0].h + '</b><span>pixels' + (files.length > 1 ? ' (page ' + pages[0] + ')' : '') + '</span></div><div class="t-stat"><b>' + kb(out.blob.size) + '</b><span>' + (files.length > 1 ? 'ZIP size' : 'file size') + '</span></div></div>';
        const a = document.createElement('button'); a.type = 'button'; a.className = 't-btn primary'; a.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Download ' + (files.length > 1 ? 'ZIP' : ext.toUpperCase());
        a.addEventListener('click', () => download(out.blob, out.name)); box.appendChild(a); download(out.blob, out.name);
        cmsg('Done. ' + files.length + ' page' + (files.length > 1 ? 's' : '') + ' saved as ' + ext.toUpperCase() + (hasOps() ? ', with your covers.' : '.'), 't-ok');
        event('tool_pdf_cover_img', { pages: files.length, fmt });
    }
    $('#wmCoverGo').addEventListener('click', async () => {
        if (edBusy || !pjOrig) return; const fmt = $('#wmFmt').value;
        if (fmt !== 'pdf') { edBusy = true; $('#wmCoverGo').disabled = true; $('#wmCoverOut').innerHTML = ''; try { await saveImages(fmt); } catch (e) { cmsg('The pictures could not be made: ' + esc(e.message), 't-warn'); } edBusy = false; btnState(); return; }
        if (!hasOps()) return; edBusy = true; const btn = $('#wmCoverGo'); btn.disabled = true; $('#wmCoverOut').innerHTML = '';
        try {
            const P = await pdflib(), srcBytes = afterBytes || bytes, src = await edSource(), lib = await P.PDFDocument.load(srcBytes, { updateMetadata: false }), out = await P.PDFDocument.create();
            let done = 0;
            for (let p = 1; p <= src.numPages; p++) {
                const ops = opsFor(p);
                if (!ops.length) { const [cp] = await out.copyPages(lib, [p - 1]); out.addPage(cp); continue; }
                cmsg('Saving page ' + p + ' of ' + src.numPages + '…'); await new Promise(r => setTimeout(r, 0));
                const { c, v } = await pageCanvas(src, p);
                const blob = await canvasBlob(c, 'image/jpeg', 0.85), img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
                out.addPage([v.width, v.height]).drawImage(img, { x: 0, y: 0, width: v.width, height: v.height });
                c.width = c.height = 0; done++;
            }
            const data = await out.save({ useObjectStreams: true }), blob = new Blob([data], { type: 'application/pdf' }), name = baseName(file.name) + '-covered.pdf';
            const box = $('#wmCoverOut'); box.innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + done + '</b><span>page' + (done > 1 ? 's' : '') + ' changed</span></div><div class="t-stat"><b>' + (src.numPages - done) + '</b><span>left as they were</span></div><div class="t-stat"><b>' + kb(blob.size) + '</b><span>new file (was ' + kb(srcBytes.length) + ')</span></div></div>';
            const a = document.createElement('button'); a.type = 'button'; a.className = 't-btn primary'; a.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Download PDF';
            a.addEventListener('click', () => download(blob, name)); box.appendChild(a); download(blob, name);
            cmsg('Done. ' + done + ' page' + (done > 1 ? 's were' : ' was') + ' saved with your changes; changed pages are now pictures.', 't-ok');
            event('tool_pdf_cover', { pages: done });
        } catch (e) { cmsg('The PDF could not be saved: ' + esc(e.message), 't-warn'); }
        edBusy = false; btnState();
    });
})();
