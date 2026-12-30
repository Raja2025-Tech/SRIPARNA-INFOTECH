(function () {
    'use strict';
    const { $, num, kb, esc, download, drop, loadImage, event, zip } = window.SIT;
    const { encodeToRange, toBlob } = window.SIIMG;
    const list = $('#icList'); if (!list) return;
    let items = [];
    const ext = t => t === 'image/png' ? 'png' : t === 'image/webp' ? 'webp' : 'jpg';
    const mode = () => $('#icMode').value;
    const modeUi = () => { const m = mode(); $('#icLongW').hidden = m !== 'long'; $('#icPctW').hidden = m !== 'pct'; $('#icExW').hidden = m !== 'exact'; $('#icFitW').hidden = m !== 'exact' && m !== 'print'; $('#icPrW').hidden = m !== 'print'; };
    $('#icMode').addEventListener('input', modeUi);
    /* one-tap presets: target KB and/or size */
    document.querySelectorAll('[data-ic]').forEach(b => b.addEventListener('click', () => { const [k, m, a, c] = b.dataset.ic.split(','); $('#icTarget').value = k || ''; if (m) { $('#icMode').value = m; if (m === 'long') $('#icLong').value = a; if (m === 'exact') { $('#icW').value = a; $('#icH').value = c; } } $('#icFmt').value = 'image/jpeg'; modeUi(); document.querySelectorAll('[data-ic]').forEach(x => x.classList.toggle('primary', x === b)); if (items.length) $('#icGo').click(); }));
    /* write DPI into the JPEG's JFIF header so print and form checks read it */
    async function setDpi(blob, dpi) { if (!dpi || blob.type !== 'image/jpeg') return blob; const u = new Uint8Array(await blob.arrayBuffer()); let i = 2; while (i < u.length - 18 && u[i] === 0xFF && u[i + 1] !== 0xDA) { if (u[i + 1] === 0xE0 && u[i + 4] === 0x4A && u[i + 5] === 0x46 && u[i + 6] === 0x49 && u[i + 7] === 0x46) { u[i + 11] = 1; u[i + 12] = dpi >> 8; u[i + 13] = dpi & 255; u[i + 14] = dpi >> 8; u[i + 15] = dpi & 255; break; } i += 2 + (u[i + 2] << 8 | u[i + 3]); } return new Blob([u], { type: 'image/jpeg' }); }
    $('#icQ').addEventListener('input', e => { $('#icQv').textContent = e.target.value; });
    const btns = () => { const n = items.length; $('#icGo').disabled = !n; $('#icClear').disabled = !n; $('#icAll').disabled = $('#icZip').disabled = !items.some(i => i.out); };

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
        if (m === 'print') { const u = $('#icPrU').value === 'in' ? 25.4 : 10, d = num($('#icDpi').value, 300) || 300; return [num($('#icPrW2').value, 3.5) * u / 25.4 * d, num($('#icPrH').value, 4.5) * u / 25.4 * d]; }
        return [w0, h0];
    }
    $('#icGo').addEventListener('click', async () => {
        const fmt = $('#icFmt').value, target = num($('#icTarget').value, 0) * 1024, q = num($('#icQ').value, 80) / 100;
        $('#icGo').disabled = true; let saved = 0, before = 0;
        for (let i = 0; i < items.length; i++) {
            const it = items[i]; $('#icMsg').textContent = 'Working on ' + (i + 1) + ' of ' + items.length + '…';
            let [w, h] = size(it.img).map(v => Math.max(1, Math.round(v)));
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const x = c.getContext('2d');
            if (fmt === 'image/jpeg' || mode() === 'exact' || mode() === 'print') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
            x.imageSmoothingQuality = 'high';
            const iw = it.img.naturalWidth, ih = it.img.naturalHeight, fit = $('#icFit').value;
            if ((mode() === 'exact' || mode() === 'print') && fit !== 'stretch') {
                const k = fit === 'cover' ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
                x.drawImage(it.img, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
            } else x.drawImage(it.img, 0, 0, w, h);
            const wm = $('#icWm').value.trim();
            if (wm) {
                const pos = $('#icWmPos').value; x.save(); x.textBaseline = 'middle';
                if (pos === 'br') { const fs = Math.max(12, Math.round(Math.min(w, h) * 0.045)); x.font = '700 ' + fs + 'px Arial, sans-serif'; x.textAlign = 'right'; x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillText(wm, w - fs * 0.8 + 1, h - fs + 1); x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillText(wm, w - fs * 0.8, h - fs); }
                else { const fs = Math.max(14, Math.round(Math.min(w, h) * (pos === 'c' ? 0.1 : 0.05))); x.font = '700 ' + fs + 'px Arial, sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,0.35)'; x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = Math.max(1, fs / 18);
                    x.translate(w / 2, h / 2); x.rotate(-Math.PI / 8);
                    if (pos === 'c') { x.fillText(wm, 0, 0); x.strokeText(wm, 0, 0); }
                    else { const tw = x.measureText(wm).width + fs * 2; for (let yy = -h; yy < h; yy += fs * 3) for (let xx = -w; xx < w; xx += tw) { x.fillText(wm, xx, yy); x.strokeText(wm, xx, yy); } } }
                x.restore();
            }
            const minB = num($('#icMin').value, 0) * 1024;
            let blob, shrunk = false;
            if (target && fmt !== 'image/png') {
                let r = await encodeToRange(c, fmt, minB, target);
                // A phone photo squeezed into 20-50 KB at full size comes out blurry blocks or not at all.
                // Unless the pixel size was fixed, make the picture smaller until it fits at a decent quality.
                if ((mode() === 'none' || mode() === 'long' || mode() === 'pct') && (!r.fits || (r.quality !== null && r.quality < 0.55))) {
                    // find the largest size that still fits at a decent quality (binary search on scale)
                    const at = async k => {
                        const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
                        const s2 = document.createElement('canvas'); s2.width = cw; s2.height = ch;
                        const x2 = s2.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, cw, ch); x2.imageSmoothingQuality = 'high'; x2.drawImage(c, 0, 0, cw, ch);
                        const res = await encodeToRange(s2, fmt, minB, target); s2.width = s2.height = 0; res.w = cw; res.h = ch; return res;
                    };
                    let lo = Math.min(1, 160 / Math.max(w, h)), hi = 1, good = null, any = r.fits ? r : null;
                    for (let i = 0; i < 8; i++) {
                        const k = Math.sqrt(lo * hi), res = await at(k);
                        if (res.fits && res.quality >= 0.55) { good = res; lo = k; } else { hi = k; if (res.fits && (!any || res.w > any.w)) any = res; }
                        if (hi / lo < 1.06) break;
                    }
                    const pick = good || any;
                    if (pick && pick.w) { r = pick; w = pick.w; h = pick.h; shrunk = true; }
                    else if (pick) r = pick;
                }
                blob = r.blob;
            } else blob = await toBlob(c, fmt, q);
            blob = await setDpi(blob, num($('#icDpi').value, 0) || (mode() === 'print' ? 300 : 0));
            if (it.out) URL.revokeObjectURL(it.outUrl);
            it.out = blob; it.outUrl = URL.createObjectURL(blob); it.name = ($('#icName').value === 'seq' ? 'photo-' + String(i + 1).padStart(2, '0') : it.file.name.replace(/\.[^.]+$/, '') + '-' + w + 'x' + h) + '.' + ext(fmt);
            before += it.file.size; saved += it.file.size - blob.size;
            const over = target && blob.size > target;
            it.el.querySelector('img').src = it.outUrl;
            it.el.querySelector('.st').innerHTML = w + ' × ' + h + ' · <strong>' + kb(blob.size) + '</strong>' + (over ? ' <span class="t-badge warn">over target</span>' : '') + (shrunk ? ' <span class="t-badge">made smaller to fit</span>' : '');
            let b = it.el.querySelector('.t-btn');
            if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 't-btn'; b.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Download'; it.el.appendChild(b); b.addEventListener('click', () => download(it.out, it.name)); }
        }
        $('#icMsg').textContent = 'Done. ' + (saved > 0 ? 'Saved ' + kb(saved) + ' (' + Math.round(saved / before * 100) + '% smaller).' : 'Files are not smaller — try a lower quality or a smaller size.') + (fmt === 'image/png' && target ? ' PNG ignores the target size.' : '');
        event('tool_made', { tool: 'image-compressor', count: items.length });
        btns();
    });
    $('#icZip').addEventListener('click', async () => { const files = items.filter(i => i.out).map(i => ({ name: i.name, blob: i.out })); download(await zip(files), 'images.zip'); });
    $('#icAll').addEventListener('click', async () => { for (const it of items) if (it.out) { download(it.out, it.name); await new Promise(r => setTimeout(r, 350)); } });
    $('#icClear').addEventListener('click', () => { items.forEach(i => { URL.revokeObjectURL(i.url); if (i.outUrl) URL.revokeObjectURL(i.outUrl); }); items = []; list.innerHTML = ''; $('#icMsg').textContent = ''; btns(); });
})();
