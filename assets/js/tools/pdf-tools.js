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
            if (!$('#splPages').value) $('#splPages').value = '1-' + splCount;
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

    /* ---------- compress (re-render pages as JPEG) ---------- */
    let zipFile = null;
    drop($('#zipDrop'), files => { zipFile = files[0]; $('#zipInfo').textContent = zipFile.name + ' · ' + kb(zipFile.size); $('#zipGo').disabled = false; });
    $('#zipGo').addEventListener('click', async () => {
        try {
            const [scale, q] = $('#zipLevel').value.split('|').map(Number), gray = $('#zipColor').value === 'gray';
            msg('Loading PDF engine…');
            const pj = await js(); const { PDFDocument } = await lib();
            const src = await pj.getDocument({ data: new Uint8Array(await zipFile.arrayBuffer()) }).promise;
            const doc = await PDFDocument.create();
            for (let i = 1; i <= src.numPages; i++) {
                msg('Compressing page ' + i + ' of ' + src.numPages + '…');
                const page = await src.getPage(i), vp1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale });
                const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
                const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
                await page.render({ canvasContext: x, viewport: vp }).promise;
                if (gray) { const g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const gx = g.getContext('2d'); gx.filter = 'grayscale(1)'; gx.drawImage(c, 0, 0); x.drawImage(g, 0, 0); }
                const jpg = await doc.embedJpg(await (await toBlob(c, q)).arrayBuffer());
                doc.addPage([vp1.width, vp1.height]).drawImage(jpg, { x: 0, y: 0, width: vp1.width, height: vp1.height });
            }
            const bytes = await doc.save(); msg('');
            const smaller = bytes.length < zipFile.size;
            result(bytes, zipFile.name.replace(/\.pdf$/i, '') + '-compressed.pdf',
                smaller ? '<p class="t-ok">' + kb(zipFile.size) + ' → ' + kb(bytes.length) + ' (' + Math.round((1 - bytes.length / zipFile.size) * 100) + '% smaller).</p>' :
                    '<p class="t-warn">This PDF is already compact — the result is not smaller. Try a smaller level or black &amp; white.</p>');
        } catch (e) { fail(new Error('This PDF could not be compressed. It may be damaged or password protected.')); }
    });
})();
