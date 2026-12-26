(function () {
    'use strict';
    const { $, kb, esc, download, drop, baseName, canvasBlob } = window.SIT;
    const { openPdf, pageList, renderPage, passPrompt } = window.SIPDF;
    const out = $('#pwOut'); if (!out) return;
    let doc = null, file = null;
    const msg = (t, c) => { const m = $('#pwMsg'); m.className = c || 't-note'; m.textContent = t; };
    drop($('#pwDrop'), async files => {
        const f = files.find(x => /\.pdf$/i.test(x.name) || x.type === 'application/pdf'); if (!f) return msg('Please choose a PDF.', 't-warn');
        out.innerHTML = '';
        try { doc = await openPdf(f, passPrompt($('#pwPass'))); file = f; }
        catch (e) { doc = null; return msg(e.message, 't-warn'); }
        $('#pwInfo').innerHTML = '<i class="fa-solid fa-file-pdf" aria-hidden="true"></i> ' + esc(f.name) + ' · ' + doc.numPages + ' pages · ' + kb(f.size);
        $('#pwGo').disabled = false; msg('');
    });
    /* Turn pdf.js text items into lines, then paragraphs with heading guesses. */
    function pageBlocks(items) {
        const rows = [];
        items.filter(i => i.str && i.str.trim() !== '' || i.hasEOL).forEach(i => {
            const y = i.transform[5], h = Math.abs(i.transform[3]) || Math.abs(i.height) || 10, xx = i.transform[4];
            let r = rows.find(r => Math.abs(r.y - y) < h * 0.5);
            if (!r) { r = { y, h, parts: [] }; rows.push(r); }
            r.h = Math.max(r.h, h); r.parts.push({ x: xx, w: i.width, s: i.str });
        });
        rows.sort((a, b) => b.y - a.y);
        const lines = rows.map(r => {
            r.parts.sort((a, b) => a.x - b.x); let s = '', end = null;
            r.parts.forEach(p => { if (end != null && p.x - end > r.h * 0.25 && !/\s$/.test(s) && !/^\s/.test(p.s)) s += p.x - end > r.h * 2 ? '\t' : ' '; s += p.s; end = p.x + p.w; });
            return { y: r.y, h: r.h, x: r.parts[0] ? r.parts[0].x : 0, text: s.replace(/\s+$/, '') };
        }).filter(l => l.text.trim());
        if (!lines.length) return [];
        const hs = lines.map(l => l.h).sort((a, b) => a - b), body = hs[Math.floor(hs.length / 2)];
        const out = []; let cur = null;
        lines.forEach((l, i) => {
            const prev = lines[i - 1], gap = prev ? prev.y - l.y : 0, big = l.h > body * 1.25;
            const newPara = !cur || big !== cur.big || Math.abs(l.h - cur.h) > body * 0.2 || gap > Math.max(l.h, prev.h) * 1.6;
            if (newPara) { cur = { big, h: l.h, lines: [l.text] }; out.push(cur); }
            else cur.lines.push(l.text);
        });
        return out.map(p => {
            const joined = p.lines.reduce((s, t) => !s ? t : /-$/.test(s) ? s.slice(0, -1) + t : s + ' ' + t, '');
            const lvl = p.big ? (p.h > body * 1.7 ? 0 : 1) : null;
            return { t: 'p', text: $('#pwLines').checked ? p.lines.join('\n') : joined, size: Math.max(9, Math.min(28, Math.round(p.h * 0.95))), bold: p.big, outline: lvl };
        });
    }
    $('#pwGo').addEventListener('click', async () => {
        if (!doc) return;
        const pages = pageList($('#pwPages').value, doc.numPages); if (!pages.length) return msg('No pages match.', 't-warn');
        const mode = $('#pwMode').value; $('#pwGo').disabled = true; out.innerHTML = '';
        const blocks = []; let scanned = 0, ocrd = 0;
        try {
            for (let i = 0; i < pages.length; i++) {
                msg('Reading page ' + pages[i] + ' (' + (i + 1) + ' of ' + pages.length + ')…');
                if (i) blocks.push({ t: 'break' });
                const page = await doc.getPage(pages[i]), tc = await page.getTextContent();
                const text = tc.items.map(t => t.str).join('').trim();
                const isScan = text.length < 25;
                if (isScan) scanned++;
                const ocr = isScan && mode !== 'image' && $('#pwOcr').checked && window.SIOCR;
                if (ocr) {
                    msg('Reading the scanned page ' + pages[i] + ' (' + (i + 1) + ' of ' + pages.length + ')… the first time takes a little longer.');
                    const c = await renderPage(doc, pages[i], 250 / 72);
                    try {
                        const r = await window.SIOCR.read(c, $('#pwOcrLang').value, m => { if (m.status === 'recognizing text') msg('Reading the scanned page ' + pages[i] + '… ' + Math.round(m.progress * 100) + '%'); });
                        if (mode === 'both') { blocks.push({ t: 'img', blob: await canvasBlob(c, 'image/jpeg', 0.8), w: c.width / 2.6, h: c.height / 2.6 }); blocks.push({ t: 'break' }); }
                        r.text.split(/\n{2,}/).forEach(par => { if (par.trim()) blocks.push({ t: 'p', text: $('#pwLines').checked ? par : par.replace(/\n/g, ' '), size: 11 }); });
                        ocrd++;
                    } catch (e) { blocks.push({ t: 'img', blob: await canvasBlob(c, 'image/jpeg', 0.85), w: c.width / 2.6, h: c.height / 2.6 }); }
                    c.width = 0;
                } else if (mode === 'image' || isScan || mode === 'both') {
                    const c = await renderPage(doc, pages[i], 150 / 72);
                    blocks.push({ t: 'img', blob: await canvasBlob(c, 'image/jpeg', 0.85), w: c.width / 1.5625, h: c.height / 1.5625 });
                    c.width = 0;
                    if (mode === 'both' && !isScan) blocks.push({ t: 'break' });
                }
                if (mode !== 'image' && !isScan) blocks.push(...pageBlocks(tc.items));
            }
            msg('Building the Word file…');
            const blob = await window.SIDOCX.build(blocks, { title: baseName(file.name), margin: mode === 'image' ? 400 : 1134 });
            const name = baseName(file.name) + '.docx';
            const paras = blocks.filter(b => b.t === 'p').length;
            out.innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + pages.length + ' pages</b><span>' + esc(name) + '</span></div><div class="t-stat"><b>' + paras + '</b><span>paragraphs and headings</span></div><div class="t-stat"><b>' + kb(blob.size) + '</b><span>file size</span></div></div>' +
                (ocrd ? '<p class="t-note">' + ocrd + ' scanned page' + (ocrd > 1 ? 's were' : ' was') + ' typed out by reading the page photo. Check names and numbers once.</p>' : '') +
                (scanned > ocrd ? '<p class="t-warn">' + (scanned - ocrd) + ' page' + (scanned - ocrd > 1 ? 's look' : ' looks') + ' scanned (a photo with no text inside) and ' + (scanned - ocrd > 1 ? 'were' : 'was') + ' added as a picture. Tick "Type out scanned pages" to read the text from ' + (scanned - ocrd > 1 ? 'them' : 'it') + '.</p>' : '');
            const b = document.createElement('button'); b.type = 'button'; b.className = 't-btn primary'; b.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Download Word file';
            b.addEventListener('click', () => download(blob, name)); out.appendChild(b);
            msg('Done. Open it in Word, WPS Office or Google Docs.', 't-ok');
            download(blob, name);
        } catch (e) { msg('Could not convert: ' + e.message, 't-warn'); }
        $('#pwGo').disabled = false;
    });
})();
