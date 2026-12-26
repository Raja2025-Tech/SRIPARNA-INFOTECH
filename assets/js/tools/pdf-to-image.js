(function () {
    'use strict';
    const { $, kb, esc, download, drop, zip, baseName, canvasBlob } = window.SIT;
    const { openPdf, pageList, renderPage, passPrompt } = window.SIPDF;
    const list = $('#p2List'); if (!list) return;
    let doc = null, file = null, outs = [];
    const msg = t => { $('#p2Msg').textContent = t; };
    $('#p2Q').addEventListener('input', e => { $('#p2Qv').textContent = e.target.value; });
    $('#p2Fmt').addEventListener('input', () => { $('#p2QW').hidden = $('#p2Fmt').value === 'image/png'; });
    drop($('#p2Drop'), async files => {
        const f = files.find(x => /\.pdf$/i.test(x.name) || x.type === 'application/pdf'); if (!f) return msg('Please choose a PDF.');
        list.innerHTML = ''; outs = []; $('#p2Zip').disabled = true;
        try { doc = await openPdf(f, passPrompt($('#p2Pass'))); file = f; }
        catch (e) { doc = null; return msg(e.message); }
        $('#p2Info').innerHTML = '<i class="fa-solid fa-file-pdf" aria-hidden="true"></i> ' + esc(f.name) + ' · ' + doc.numPages + ' page' + (doc.numPages > 1 ? 's' : '') + ' · ' + kb(f.size);
        $('#p2Go').disabled = false; msg('');
    });
    $('#p2Go').addEventListener('click', async () => {
        if (!doc) return;
        const pages = pageList($('#p2Pages').value, doc.numPages); if (!pages.length) return msg('No pages match. Use a range like 1-3, 5.');
        const dpi = +$('#p2Dpi').value, type = $('#p2Fmt').value, q = +$('#p2Q').value / 100, ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
        const gray = $('#p2Gray').checked;
        $('#p2Go').disabled = true; list.innerHTML = ''; outs = [];
        const name = baseName(file.name);
        for (let i = 0; i < pages.length; i++) {
            msg('Converting page ' + pages[i] + ' (' + (i + 1) + ' of ' + pages.length + ')…');
            let c;
            try { c = await renderPage(doc, pages[i], dpi / 72); }
            catch (e) { c = await renderPage(doc, pages[i], 150 / 72); msg('Page ' + pages[i] + ' was too large for this device, made at 150 DPI.'); }
            if (gray) { const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let j = 0; j < a.length; j += 4) { const y = a[j] * .299 + a[j + 1] * .587 + a[j + 2] * .114; a[j] = a[j + 1] = a[j + 2] = y; } x.putImageData(d, 0, 0); }
            const blob = await canvasBlob(c, type, q), fn = name + '-page-' + String(pages[i]).padStart(2, '0') + '.' + ext;
            outs.push({ name: fn, blob });
            const el = document.createElement('div'); el.className = 't-thumb';
            const url = URL.createObjectURL(blob);
            el.innerHTML = '<img alt="Page ' + pages[i] + '" src="' + url + '"><b>Page ' + pages[i] + '</b><span class="st">' + c.width + ' × ' + c.height + ' · ' + kb(blob.size) + '</span>';
            const b = document.createElement('button'); b.type = 'button'; b.className = 't-btn'; b.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Save';
            b.addEventListener('click', () => download(blob, fn)); el.appendChild(b); list.appendChild(el);
            c.width = c.height = 0;
        }
        const total = outs.reduce((s, o) => s + o.blob.size, 0);
        msg('Done: ' + outs.length + ' image' + (outs.length > 1 ? 's' : '') + ', ' + kb(total) + ' in total.');
        $('#p2Zip').disabled = false; $('#p2Go').disabled = false;
        if (outs.length === 1) download(outs[0].blob, outs[0].name);
    });
    $('#p2Zip').addEventListener('click', async () => { if (outs.length) download(await zip(outs), baseName(file.name) + '-images.zip'); });
})();
