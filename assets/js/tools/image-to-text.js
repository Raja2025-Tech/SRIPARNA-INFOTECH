/* Image to Text (OCR): photos, screenshots and scanned PDFs to editable
   English, Bengali or Hindi text, all on the device. */
(function () {
    'use strict';
    const { $, esc, kb, download, drop, loadImage, copy, baseName, event } = window.SIT;
    const out = $('#otText'); if (!out) return;
    let pages = [], name = 'text';
    const msg = (t, c) => { const m = $('#otMsg'); m.className = c || 't-note'; m.textContent = t; };
    const langs = () => { const l = ['eng', 'ben', 'hin'].filter(k => $('#ot-' + k).checked); return l.length ? l.join('+') : 'eng'; };
    const bar = p => { $('#otBar').style.width = Math.round(p * 100) + '%'; };
    function thumbs() {
        $('#otPages').innerHTML = pages.map((p, i) => '<div class="t-thumb"><img alt="Page ' + (i + 1) + '" src="' + p.url + '" style="transform:rotate(' + p.rot + 'deg)"><b>' + esc(p.label) + '</b><div class="t-inline"><button type="button" class="t-btn small" data-rot="' + i + '" aria-label="Rotate page ' + (i + 1) + '"><i class="fa-solid fa-rotate-right" aria-hidden="true"></i></button><button type="button" class="t-btn small" data-rm="' + i + '" aria-label="Remove page ' + (i + 1) + '"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div></div>').join('');
        $('#otGo').disabled = !pages.length;
    }
    $('#otPages').addEventListener('click', e => {
        const r = e.target.closest('[data-rot]'), x = e.target.closest('[data-rm]');
        if (r) { pages[+r.dataset.rot].rot = (pages[+r.dataset.rot].rot + 90) % 360; thumbs(); }
        if (x) { pages.splice(+x.dataset.rm, 1); thumbs(); }
    });
    const toCanvas = img => { const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; c.getContext('2d').drawImage(img, 0, 0); return c; };
    async function add(files) {
        msg('Opening…');
        for (const f of files) {
            try {
                if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
                    const { openPdf, renderPage, passPrompt } = window.SIPDF;
                    const doc = await openPdf(f, passPrompt($('#otPass')));
                    const n = Math.min(doc.numPages, 30);
                    for (let i = 1; i <= n; i++) { msg('Reading PDF page ' + i + ' of ' + n + '…'); const c = await renderPage(doc, i, 220 / 72); pages.push({ c, rot: 0, url: c.toDataURL('image/jpeg', 0.6), label: baseName(f.name) + ' p' + i }); }
                    if (doc.numPages > 30) msg('Only the first 30 pages were added.', 't-warn');
                } else {
                    const img = await loadImage(f); const c = toCanvas(img);
                    pages.push({ c, rot: 0, url: c.toDataURL('image/jpeg', 0.6), label: f.name || 'Pasted image' });
                }
                name = baseName(f.name || 'text');
            } catch (e) { msg((f.name || 'File') + ': ' + e.message, 't-warn'); }
        }
        thumbs(); if (pages.length) msg(pages.length + ' page' + (pages.length > 1 ? 's' : '') + ' ready. Pick the languages and press Read text.');
    }
    drop($('#otDrop'), add);
    document.addEventListener('paste', e => { const f = [...(e.clipboardData || {}).items || []].filter(i => i.type.startsWith('image/')).map(i => i.getAsFile()); if (f.length) add(f); });
    const rotated = p => { if (!p.rot) return p.c; const s = p.c, c = document.createElement('canvas'), q = p.rot % 180; c.width = q ? s.height : s.width; c.height = q ? s.width : s.height; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(p.rot * Math.PI / 180); x.drawImage(s, -s.width / 2, -s.height / 2); return c; };
    $('#otGo').addEventListener('click', async () => {
        if (!pages.length) return;
        const L = langs(), btn = $('#otGo'); btn.disabled = true; bar(0.02);
        const texts = []; let conf = 0;
        try {
            for (let i = 0; i < pages.length; i++) {
                const base = i / pages.length;
                const r = await window.SIOCR.read(rotated(pages[i]), L, m => {
                    if (m.status === 'recognizing text') { bar(base + m.progress / pages.length); msg('Reading page ' + (i + 1) + ' of ' + pages.length + '… ' + Math.round(m.progress * 100) + '%'); }
                    else if (/loading|initiali/.test(m.status)) msg('Getting the reader ready (first time downloads about ' + (2 + L.split('+').length * 1.5).toFixed(0) + ' MB, then it is quick)…');
                }, { psm: $('#otLayout').value });
                texts.push(r.text); conf += r.confidence;
            }
            out.value = texts.join('\n\n— — —\n\n'); bar(1);
            const avg = conf / pages.length;
            msg(avg >= 80 ? 'Done. Check names and numbers once before using the text.' : avg >= 60 ? 'Done, but some words may be wrong. Check the text carefully.' : 'Done, but the picture is hard to read. A sharper, straighter photo in good light gives much better results.', avg >= 80 ? 't-ok' : 't-warn');
            $('#otStats').textContent = (out.value.match(/\S+/g) || []).length + ' words · reading confidence ' + Math.round(avg) + '%';
            ['otCopy', 'otTxt', 'otDoc'].forEach(id => { $('#' + id).disabled = false; });
            event('tool_ocr', { langs: L, pages: pages.length });
        } catch (e) { msg('Could not read the text: ' + (e && e.message ? e.message : e) + '. Check your internet for the first use, then try again.', 't-warn'); bar(0); }
        btn.disabled = false;
    });
    $('#otCopy').addEventListener('click', e => copy(out.value, e.currentTarget));
    $('#otTxt').addEventListener('click', () => download(new Blob([out.value], { type: 'text/plain;charset=utf-8' }), name + '.txt'));
    $('#otDoc').addEventListener('click', async () => { const blocks = out.value.split('\n').map(t => ({ t: 'p', text: t, size: 12, after: 60 })); download(await window.SIDOCX.build(blocks, { title: name }), name + '.docx'); });
    $('#otClear').addEventListener('click', () => { pages = []; thumbs(); out.value = ''; bar(0); msg(''); $('#otStats').textContent = ''; });
})();
