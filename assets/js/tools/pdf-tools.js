/* PDF tools: photos→PDF with a size cap, merge, extract pages, compress
   scanned PDFs. pdf-lib and pdf.js are vendored in /assets/vendor and only
   loaded when first needed. */
(function () {
    'use strict';
    const { $, num, kb, esc, download, drop, loadImage, loadScript, event } = window.SIT;
    if (!$('#pdfOut')) return;
    const msg = t => { $('#pdfMsg').textContent = t || ''; };
    const out = $('#pdfOut');
    let PDFLib = null, pdfjs = null;
    async function lib() { if (!PDFLib) { await loadScript('/assets/vendor/pdf-lib.min.js'); PDFLib = window.PDFLib; } return PDFLib; }
    async function js() {
        if (!pdfjs) { pdfjs = await import('/assets/vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdfjs/pdf.worker.min.mjs'; }
        return pdfjs;
    }
    const toBlob = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
    const A4 = [595.28, 841.89];
    function result(bytes, name, extra) {
        const blob = new Blob([bytes], { type: 'application/pdf' });
        out.innerHTML = '<div class="t-result"><div class="t-stats"><div class="t-stat hl"><b>' + kb(blob.size) + '</b><span>' + esc(name) + '</span></div></div>' +
            (extra || '') + '<div class="t-actions"><button type="button" class="t-btn primary" id="pdfDl"><i class="fa-solid fa-download" aria-hidden="true"></i> Download PDF</button></div></div>';
        $('#pdfDl').addEventListener('click', () => download(blob, name));
        event('tool_made', { tool: 'pdf', file: name });
    }
    function listUI(ul, arr, label) {
        ul.innerHTML = arr.map((f, i) => '<li><i class="fa-solid fa-file" aria-hidden="true"></i><span class="grow">' + (i + 1) + '. ' + esc(f.name) + ' · ' + kb(f.size) + '</span>' +
            '<button type="button" class="t-btn" data-up="' + i + '" aria-label="Move up"' + (i ? '' : ' disabled') + '><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button>' +
            '<button type="button" class="t-btn" data-rm="' + i + '" aria-label="Remove"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></li>').join('');
        ul.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; listUI(ul, arr, label); });
        ul.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { arr.splice(+b.dataset.rm, 1); listUI(ul, arr, label); label(); });
        label();
    }
    const fail = e => { msg(''); out.innerHTML = '<p class="t-err">' + esc(e && e.message ? e.message : 'Something went wrong with this file.') + '</p>'; };

    /* ---------- photos → PDF ---------- */
    const imgs = [];
    const imgBtn = () => { $('#imgGo').disabled = !imgs.length; };
    drop($('#imgDrop'), files => { files.filter(f => /^image\//.test(f.type)).forEach(f => imgs.push(f)); listUI($('#imgList'), imgs, imgBtn); });
    async function prep(file, longSide, gray) {
        const img = await loadImage(file);
        const k = Math.min(1, longSide / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        if (gray) x.filter = 'grayscale(1) contrast(1.15)';
        x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
        return c;
    }
    $('#imgGo').addEventListener('click', async () => {
        try {
            const { PDFDocument } = await lib();
            const max = num($('#imgMax').value, 500) * 1024, gray = $('#imgColor').value === 'gray', a4 = $('#imgPage').value === 'a4';
            // Try progressively lighter settings until the PDF fits.
            const steps = [[2000, 0.85], [1700, 0.75], [1500, 0.65], [1300, 0.55], [1100, 0.5], [950, 0.42], [800, 0.36], [650, 0.3]];
            let bytes = null, used = null;
            for (const [side, q] of steps) {
                msg('Making PDF… (' + side + ' px, quality ' + Math.round(q * 100) + '%)');
                const doc = await PDFDocument.create();
                for (const f of imgs) {
                    const c = await prep(f, side, gray);
                    const jpg = await doc.embedJpg(await (await toBlob(c, q)).arrayBuffer());
                    if (a4) {
                        const land = c.width > c.height, [pw, ph] = land ? [A4[1], A4[0]] : A4, m = 18;
                        const s = Math.min((pw - 2 * m) / c.width, (ph - 2 * m) / c.height);
                        const p = doc.addPage([pw, ph]);
                        p.drawImage(jpg, { x: (pw - c.width * s) / 2, y: (ph - c.height * s) / 2, width: c.width * s, height: c.height * s });
                    } else {
                        const p = doc.addPage([c.width * 0.75, c.height * 0.75]);
                        p.drawImage(jpg, { x: 0, y: 0, width: c.width * 0.75, height: c.height * 0.75 });
                    }
                }
                bytes = await doc.save(); used = [side, q];
                if (bytes.length <= max) break;
            }
            msg('');
            result(bytes, 'documents.pdf', bytes.length > max ? '<p class="t-warn">Could not get under ' + kb(max) + ' with ' + imgs.length + ' page(s). Try black &amp; white, fewer pages, or a higher limit.</p>' :
                '<p class="t-ok"><i class="fa-solid fa-check" aria-hidden="true"></i> ' + imgs.length + ' page(s), under your ' + kb(max) + ' limit.</p>');
        } catch (e) { fail(e); }
    });

    /* ---------- merge ---------- */
    const pdfs = [];
    const mrgBtn = () => { $('#mrgGo').disabled = pdfs.length < 2; };
    drop($('#mrgDrop'), files => { files.filter(f => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)).forEach(f => pdfs.push(f)); listUI($('#mrgList'), pdfs, mrgBtn); });
    $('#mrgGo').addEventListener('click', async () => {
        try {
            const { PDFDocument } = await lib(); msg('Merging…');
            const doc = await PDFDocument.create(); let pages = 0;
            for (const f of pdfs) {
                const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
                (await doc.copyPages(src, src.getPageIndices())).forEach(p => { doc.addPage(p); pages++; });
            }
            const bytes = await doc.save(); msg('');
            result(bytes, 'merged.pdf', '<p class="t-ok">' + pdfs.length + ' files, ' + pages + ' pages.</p>');
        } catch (e) { fail(new Error('One of the PDFs could not be read. If it is password protected, remove the password first.')); }
    });

    /* ---------- extract pages ---------- */
    let splFile = null, splCount = 0;
    drop($('#splDrop'), async files => {
        try {
            const { PDFDocument } = await lib(); splFile = files[0];
            const d = await PDFDocument.load(await splFile.arrayBuffer(), { ignoreEncryption: true }); splCount = d.getPageCount();
            $('#splInfo').textContent = splFile.name + ' · ' + splCount + ' pages'; $('#splGo').disabled = false;
            $('#splPages').value = '1-' + splCount;
        } catch (e) { fail(new Error('This PDF could not be opened.')); }
    });
    function pages(spec, n) {
        const set = [];
        spec.split(',').forEach(part => {
            const m = part.trim().match(/^(\d+)\s*(?:-\s*(\d+))?$/); if (!m) return;
            let a = +m[1], b = m[2] ? +m[2] : a; if (a > b) [a, b] = [b, a];
            for (let i = Math.max(1, a); i <= Math.min(n, b); i++) set.push(i - 1);
        });
        return set;
    }
    $('#splGo').addEventListener('click', async () => {
        try {
            const { PDFDocument } = await lib();
            const idx = pages($('#splPages').value, splCount);
            if (!idx.length) return fail(new Error('Enter page numbers between 1 and ' + splCount + '.'));
            const src = await PDFDocument.load(await splFile.arrayBuffer(), { ignoreEncryption: true });
            const doc = await PDFDocument.create();
            (await doc.copyPages(src, idx)).forEach(p => doc.addPage(p));
            result(await doc.save(), 'pages.pdf', '<p class="t-ok">' + idx.length + ' page(s) extracted.</p>');
        } catch (e) { fail(e); }
    });

    /* ---------- organize: thumbnails, rotate, delete, reorder, numbers, watermark ---------- */
    let orgFile = null, orgPages = [];
    const orgDraw = () => {
        $('#orgThumbs').innerHTML = orgPages.map((p, i) => '<div class="t-thumb" data-i="' + i + '"><img alt="Page ' + (p.src + 1) + '" src="' + p.url + '" style="transform:rotate(' + p.rot + 'deg)"><b>Page ' + (p.src + 1) + (p.rot ? ' · ' + p.rot + '°' : '') + '</b>' +
            '<div class="t-inline"><button type="button" class="t-btn" data-a="left" aria-label="Move earlier"' + (i ? '' : ' disabled') + '><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>' +
            '<button type="button" class="t-btn" data-a="rot" aria-label="Rotate"><i class="fa-solid fa-rotate-right" aria-hidden="true"></i></button>' +
            '<button type="button" class="t-btn" data-a="del" aria-label="Delete page"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>' +
            '<button type="button" class="t-btn" data-a="right" aria-label="Move later"' + (i < orgPages.length - 1 ? '' : ' disabled') + '><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div></div>').join('');
        $('#orgGo').disabled = !orgPages.length;
        $('#orgInfo').textContent = orgFile ? orgFile.name + ' · ' + orgPages.length + ' page(s) kept' : '';
    };
    $('#orgThumbs').addEventListener('click', e => {
        const b = e.target.closest('[data-a]'); if (!b) return; const i = +b.closest('[data-i]').dataset.i, a = b.dataset.a;
        if (a === 'rot') orgPages[i].rot = (orgPages[i].rot + 90) % 360;
        if (a === 'del') orgPages.splice(i, 1);
        if (a === 'left' && i) [orgPages[i - 1], orgPages[i]] = [orgPages[i], orgPages[i - 1]];
        if (a === 'right' && i < orgPages.length - 1) [orgPages[i + 1], orgPages[i]] = [orgPages[i], orgPages[i + 1]];
        orgDraw();
    });
    drop($('#orgDrop'), async files => {
        try {
            orgFile = files[0]; msg('Reading pages…');
            const pj = await js(); const src = await pj.getDocument({ data: new Uint8Array(await orgFile.arrayBuffer()) }).promise;
            orgPages = [];
            for (let i = 1; i <= src.numPages; i++) {
                const pg = await src.getPage(i), vp0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 150 / Math.max(vp0.width, vp0.height) });
                const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
                const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
                await pg.render({ canvasContext: x, viewport: vp }).promise;
                orgPages.push({ src: i - 1, rot: 0, url: c.toDataURL('image/jpeg', 0.7) });
                if (i % 5 === 0) { msg('Reading pages… ' + i + ' of ' + src.numPages); orgDraw(); }
            }
            msg(''); orgDraw();
        } catch (e) { fail(new Error('This PDF could not be opened. It may be damaged or password protected.')); }
    });
    $('#orgGo').addEventListener('click', async () => {
        try {
            const { PDFDocument, degrees, StandardFonts, rgb } = await lib();
            const src = await PDFDocument.load(await orgFile.arrayBuffer(), { ignoreEncryption: true });
            const doc = await PDFDocument.create();
            const copied = await doc.copyPages(src, orgPages.map(p => p.src));
            const font = await doc.embedFont(StandardFonts.HelveticaBold), num = $('#orgNum').value, wm = $('#orgWm').value.trim();
            copied.forEach((p, i) => {
                doc.addPage(p);
                const rot = (p.getRotation().angle + orgPages[i].rot) % 360; p.setRotation(degrees(rot));
                const { width, height } = p.getSize(), turned = rot % 180 !== 0;
                // draw in the page's own coordinate space, so text stays upright after rotation
                const W = turned ? height : width, H = turned ? width : height;
                const place = (x, y) => rot === 90 ? [width - y, x] : rot === 180 ? [width - x, height - y] : rot === 270 ? [y, height - x] : [x, y];
                const text = (t, size, x, y, opts) => { const [px, py] = place(x, y); p.drawText(t, Object.assign({ x: px, y: py, size, font, rotate: degrees(rot + (opts && opts.extraRot || 0)) }, opts && opts.style)); };
                if (num) { const t = num === 'bc' ? String(i + 1) : 'Page ' + (i + 1) + ' of ' + copied.length, size = 10, tw = font.widthOfTextAtSize(t, size); text(t, size, num === 'bc' ? (W - tw) / 2 : W - tw - 28, 18, { style: { color: rgb(0.2, 0.2, 0.2) } }); }
                if (wm) { const size = Math.min(W, H) / Math.max(4, wm.length * 0.62), tw = font.widthOfTextAtSize(wm, size); text(wm, size, W / 2 - tw / 2 * 0.92, H / 2 - tw / 2 * 0.38, { extraRot: 22, style: { color: rgb(0.6, 0.6, 0.6), opacity: 0.28 } }); }
            });
            result(await doc.save(), orgFile.name.replace(/\.pdf$/i, '') + '-edited.pdf', '<p class="t-ok">' + copied.length + ' page(s) saved.</p>');
        } catch (e) { fail(e); }
    });

    /* ---------- compress (re-render pages as JPEG) ---------- */
    let zipFile = null;
    drop($('#zipDrop'), files => { zipFile = files[0]; $('#zipInfo').textContent = zipFile.name + ' · ' + kb(zipFile.size); $('#zipGo').disabled = false; });
    $('#zipLevel').addEventListener('change', () => { $('#zipTargetWrap').hidden = $('#zipLevel').value !== 'target'; });
    $('#zipTargetWrap').hidden = $('#zipLevel').value !== 'target';
    async function compressAt(src, PDFDocument, scale, q, gray, label) {
        const doc = await PDFDocument.create();
        for (let i = 1; i <= src.numPages; i++) {
            msg(label + 'page ' + i + ' of ' + src.numPages + '…');
            const page = await src.getPage(i), vp1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale });
            const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
            const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
            await page.render({ canvasContext: x, viewport: vp }).promise;
            if (gray) { const g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const gx = g.getContext('2d'); gx.filter = 'grayscale(1)'; gx.drawImage(c, 0, 0); x.drawImage(g, 0, 0); g.width = 0; }
            const jpg = await doc.embedJpg(await (await toBlob(c, q)).arrayBuffer()); c.width = 0;
            doc.addPage([vp1.width, vp1.height]).drawImage(jpg, { x: 0, y: 0, width: vp1.width, height: vp1.height });
        }
        return doc.save();
    }
    $('#zipGo').addEventListener('click', async () => {
        const btn = $('#zipGo'); btn.disabled = true;
        try {
            const lv = $('#zipLevel').value, gray = $('#zipColor').value === 'gray';
            msg('Loading PDF engine…');
            const pj = await js(); const { PDFDocument } = await lib();
            const src = await pj.getDocument({ data: new Uint8Array(await zipFile.arrayBuffer()) }).promise;
            let bytes, extra = '';
            if (lv === 'target') {
                const max = Math.max(20, num($('#zipTarget').value, 500)) * 1024;
                const steps = [[1.6, 0.72], [1.4, 0.6], [1.25, 0.52], [1.1, 0.45], [1, 0.4], [0.9, 0.34], [0.8, 0.3], [0.7, 0.26], [0.6, 0.22], [0.5, 0.2]];
                if (zipFile.size <= max) { bytes = new Uint8Array(await zipFile.arrayBuffer()); extra = '<p class="t-ok">This PDF is already under ' + kb(max) + '. Nothing needed to change.</p>'; }
                else {
                    for (let k = 0; k < steps.length; k++) {
                        bytes = await compressAt(src, PDFDocument, steps[k][0], steps[k][1], gray, 'Try ' + (k + 1) + ': ');
                        if (bytes.length <= max) break;
                        if (k === 0 && bytes.length > max * 3) k = Math.min(steps.length - 2, k + 3); // far off: jump ahead
                    }
                    extra = bytes.length <= max ? '<p class="t-ok"><i class="fa-solid fa-check" aria-hidden="true"></i> ' + kb(zipFile.size) + ' → ' + kb(bytes.length) + ', under your ' + kb(max) + ' limit. Zoom in to check the text is still clear.</p>' :
                        '<p class="t-warn">The smallest we could make is ' + kb(bytes.length) + ', still above ' + kb(max) + '. Try black &amp; white, or remove pages you don\'t need (Extract pages tab).</p>';
                }
            } else {
                const [scale, q] = lv.split('|').map(Number);
                bytes = await compressAt(src, PDFDocument, scale, q, gray, 'Compressing ');
                extra = bytes.length < zipFile.size ? '<p class="t-ok">' + kb(zipFile.size) + ' → ' + kb(bytes.length) + ' (' + Math.round((1 - bytes.length / zipFile.size) * 100) + '% smaller).</p>' :
                    '<p class="t-warn">This PDF is already compact — the result is not smaller. Try a smaller level or black &amp; white.</p>';
            }
            msg(''); result(bytes, zipFile.name.replace(/\.pdf$/i, '') + '-compressed.pdf', extra);
        } catch (e) { fail(new Error(/password/i.test(e && e.message || '') ? 'This PDF is password protected. Remove the password first with our PDF Password Remover.' : 'This PDF could not be compressed. It may be damaged or password protected.')); }
        btn.disabled = false;
    });
})();
