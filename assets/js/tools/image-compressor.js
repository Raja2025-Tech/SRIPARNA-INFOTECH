(function () {
    'use strict';
    const { $, num, kb, esc, download, drop, loadImage, event } = window.SIT;
    const { encodeToRange, toBlob } = window.SIIMG;
    const list = $('#icList'); if (!list) return;
    let items = [];
    const ext = t => t === 'image/png' ? 'png' : t === 'image/webp' ? 'webp' : 'jpg';
    const mode = () => $('#icMode').value;
    $('#icMode').addEventListener('input', () => { $('#icLongW').hidden = mode() !== 'long'; $('#icPctW').hidden = mode() !== 'pct'; $('#icExW').hidden = mode() !== 'exact'; });
    $('#icQ').addEventListener('input', e => { $('#icQv').textContent = e.target.value; });
    const btns = () => { const n = items.length; $('#icGo').disabled = !n; $('#icClear').disabled = !n; $('#icAll').disabled = !items.some(i => i.out); };

    function card(it) {
        it.el = document.createElement('div'); it.el.className = 't-thumb';
        it.el.innerHTML = '<img alt="" src="' + it.url + '"><b>' + esc(it.file.name) + '</b><span class="st">' + it.img.naturalWidth + ' × ' + it.img.naturalHeight + ' · ' + kb(it.file.size) + '</span>';
        list.appendChild(it.el);
    }
    drop($('#icDrop'), async files => {
        for (const f of files) {
            if (!/^image\//.test(f.type)) continue;
            try { const img = await loadImage(f); const it = { file: f, img, url: img.src }; items.push(it); card(it); }
            catch (e) { $('#icMsg').textContent = f.name + ': ' + e.message; }
        }
        btns();
    });
    function size(img) {
        const w0 = img.naturalWidth, h0 = img.naturalHeight, m = mode();
        if (m === 'long') { const L = num($('#icLong').value, 1280), k = Math.min(1, L / Math.max(w0, h0)); return [w0 * k, h0 * k]; }
        if (m === 'pct') { const k = num($('#icPct').value, 50) / 100; return [w0 * k, h0 * k]; }
        if (m === 'exact') return [num($('#icW').value, w0), num($('#icH').value, h0)];
        return [w0, h0];
    }
    $('#icGo').addEventListener('click', async () => {
        const fmt = $('#icFmt').value, target = num($('#icTarget').value, 0) * 1024, q = num($('#icQ').value, 80) / 100;
        $('#icGo').disabled = true; let saved = 0, before = 0;
        for (let i = 0; i < items.length; i++) {
            const it = items[i]; $('#icMsg').textContent = 'Working on ' + (i + 1) + ' of ' + items.length + '…';
            const [w, h] = size(it.img).map(v => Math.max(1, Math.round(v)));
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const x = c.getContext('2d');
            if (fmt === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
            x.imageSmoothingQuality = 'high'; x.drawImage(it.img, 0, 0, w, h);
            const blob = target && fmt !== 'image/png' ? (await encodeToRange(c, fmt, 0, target)).blob : await toBlob(c, fmt, q);
            if (it.out) URL.revokeObjectURL(it.outUrl);
            it.out = blob; it.outUrl = URL.createObjectURL(blob); it.name = it.file.name.replace(/\.[^.]+$/, '') + '-' + w + 'x' + h + '.' + ext(fmt);
            before += it.file.size; saved += it.file.size - blob.size;
            const over = target && blob.size > target;
            it.el.querySelector('img').src = it.outUrl;
            it.el.querySelector('.st').innerHTML = w + ' × ' + h + ' · <strong>' + kb(blob.size) + '</strong>' + (over ? ' <span class="t-badge warn">over target</span>' : '');
            let b = it.el.querySelector('.t-btn');
            if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 't-btn'; b.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Download'; it.el.appendChild(b); b.addEventListener('click', () => download(it.out, it.name)); }
        }
        $('#icMsg').textContent = 'Done. ' + (saved > 0 ? 'Saved ' + kb(saved) + ' (' + Math.round(saved / before * 100) + '% smaller).' : 'Files are not smaller — try a lower quality or a smaller size.') + (fmt === 'image/png' && target ? ' PNG ignores the target size.' : '');
        event('tool_made', { tool: 'image-compressor', count: items.length });
        btns();
    });
    $('#icAll').addEventListener('click', async () => { for (const it of items) if (it.out) { download(it.out, it.name); await new Promise(r => setTimeout(r, 350)); } });
    $('#icClear').addEventListener('click', () => { items.forEach(i => { URL.revokeObjectURL(i.url); if (i.outUrl) URL.revokeObjectURL(i.outUrl); }); items = []; list.innerHTML = ''; $('#icMsg').textContent = ''; btns(); });
})();
