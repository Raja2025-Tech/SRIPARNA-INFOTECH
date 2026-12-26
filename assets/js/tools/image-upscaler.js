/* Image Upscaler: enlarges in steps of at most 2x with high-quality
   resampling, then sharpens edges tile by tile (so huge images do not need
   one giant pixel buffer). Not AI: it cannot invent detail that is not there. */
(function () {
    'use strict';
    const { $, kb, esc, download, drop, loadImage, canvasBlob, baseName, fmt } = window.SIT;
    const pv = $('#upOut'); if (!pv) return;
    let img = null, file = null, result = null;
    const msg = (t, c) => { const m = $('#upMsg'); m.className = c || 't-note'; m.innerHTML = t; };
    $('#upSharp').addEventListener('input', e => { $('#upSharpV').textContent = e.target.value; });
    drop($('#upDrop'), async files => {
        const f = files.find(x => /^image\//.test(x.type)); if (!f) return msg('Please choose a picture.', 't-warn');
        try { img = await loadImage(f); file = f; } catch (e) { return msg(e.message, 't-warn'); }
        result = null; $('#upSave').disabled = true; $('#upGo').disabled = false;
        $('#upInfo').innerHTML = esc(f.name) + ' · ' + img.naturalWidth + ' × ' + img.naturalHeight + ' px (' + fmt(img.naturalWidth * img.naturalHeight / 1e6, 1) + ' MP) · ' + kb(f.size);
        target(); msg('');
    });
    function want() {
        const w0 = img.naturalWidth, h0 = img.naturalHeight, v = $('#upTarget').value;
        if (v.startsWith('x')) { const k = +v.slice(1); return [w0 * k, h0 * k]; }
        const L = +v, k = L / Math.max(w0, h0); return [Math.round(w0 * k), Math.round(h0 * k)];
    }
    function target() {
        if (!img) return; const [w, h] = want(), mp = w * h / 1e6, phone = matchMedia('(pointer:coarse)').matches;
        $('#upPlan').innerHTML = 'Output: <b>' + w + ' × ' + h + '</b> px · ' + fmt(mp, 1) + ' megapixels' + (mp > (phone ? 16 : 140) ? ' · <span class="t-warn-inline">' + (phone ? 'too big for most phones, which will make the largest size they safely can. For 8K–16K, use a computer.' : 'very large; needs a computer with plenty of memory.') + '</span>' : '');
    }
    $('#upTarget').addEventListener('input', target);
    /* Can this browser hold a canvas of w x h? (draw one pixel and read it back) */
    function canHold(w, h) {
        try { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (!x) return false; x.fillStyle = '#f00'; x.fillRect(w - 1, h - 1, 1, 1); const ok = x.getImageData(w - 1, h - 1, 1, 1).data[0] === 255; c.width = c.height = 0; return ok; } catch (e) { return false; }
    }
    const tick = () => new Promise(r => setTimeout(r, 0));
    /* Edge-aware unsharp mask on a tile: only boosts real edges, leaves flat
       areas (skin, sky) alone so noise does not grow. */
    function sharpenTile(d, w, h, amt, thr) {
        const s = new Uint8ClampedArray(d), o = d;
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
            const i = (y * w + x) * 4;
            for (let ch = 0; ch < 3; ch++) {
                const c = s[i + ch], b = (s[i + ch - 4] + s[i + ch + 4] + s[i + ch - w * 4] + s[i + ch + w * 4]) * 0.15 + (s[i + ch - w * 4 - 4] + s[i + ch - w * 4 + 4] + s[i + ch + w * 4 - 4] + s[i + ch + w * 4 + 4]) * 0.1;
                const diff = c - b;
                if (Math.abs(diff) > thr) o[i + ch] = c + diff * amt;
            }
        }
    }
    $('#upGo').addEventListener('click', async () => {
        if (!img) return;
        let [W, H] = want(); const btn = $('#upGo'); btn.disabled = true; $('#upSave').disabled = true;
        let clamped = false;
        /* Phones run out of memory long before the canvas limit: cap by the device's RAM. */
        const mem = navigator.deviceMemory || (matchMedia('(pointer:coarse)').matches ? 4 : 8), cap = (matchMedia('(pointer:coarse)').matches ? { 1: 8, 2: 16, 4: 32, 8: 64 } : { 1: 16, 2: 36, 4: 80, 8: 140 })[Math.min(8, Math.max(1, mem))] || 32;
        if (W * H > cap * 1e6) { const k = Math.sqrt(cap * 1e6 / (W * H)); W = Math.round(W * k); H = Math.round(H * k); clamped = true; }
        while (!canHold(W, H)) { W = Math.round(W * 0.85); H = Math.round(H * 0.85); clamped = true; if (W < 100) break; }
        if (clamped) msg('This device can safely make up to about <b>' + W + ' × ' + H + '</b> px, so that is the size you will get. For 8K–16K, open this page on a computer.', 't-warn');
        await tick();
        // optional light denoise of the source before enlarging
        let cur = document.createElement('canvas'); cur.width = img.naturalWidth; cur.height = img.naturalHeight;
        let cx = cur.getContext('2d'); if ($('#upDenoise').checked) { try { cx.filter = 'blur(0.6px)'; } catch (e) {} } cx.drawImage(img, 0, 0); cx.filter = 'none';
        let step = 0; const t0 = performance.now();
        while (cur.width < W) {
            step++;
            const nw = Math.min(W, cur.width * 2), nh = Math.round(nw * H / W);
            msg('Enlarging, step ' + step + ': ' + nw + ' × ' + nh + ' px…'); await tick();
            const n = document.createElement('canvas'); n.width = nw; n.height = nh;
            const nx = n.getContext('2d'); nx.imageSmoothingEnabled = true; nx.imageSmoothingQuality = 'high'; nx.drawImage(cur, 0, 0, nw, nh);
            cur.width = cur.height = 0; cur = n;
        }
        if (cur.width > W) { const n = document.createElement('canvas'); n.width = W; n.height = H; const nx = n.getContext('2d'); nx.imageSmoothingQuality = 'high'; nx.drawImage(cur, 0, 0, W, H); cur = n; }
        const amt = +$('#upSharp').value / 100;
        if (amt > 0) {
            const T = 512, x = cur.getContext('2d', { willReadFrequently: true }); let done = 0; const tiles = Math.ceil(cur.width / T) * Math.ceil(cur.height / T);
            for (let ty = 0; ty < cur.height; ty += T) for (let tx = 0; tx < cur.width; tx += T) {
                const x0 = Math.max(0, tx - 1), y0 = Math.max(0, ty - 1), w = Math.min(cur.width, tx + T + 1) - x0, h = Math.min(cur.height, ty + T + 1) - y0;
                const d = x.getImageData(x0, y0, w, h); sharpenTile(d.data, w, h, amt * 1.4, 3 + (1 - amt) * 4);
                x.putImageData(d, x0, y0, tx - x0, ty - y0, Math.min(T, cur.width - tx), Math.min(T, cur.height - ty));
                if (++done % 24 === 0) { msg('Sharpening… ' + Math.round(done / tiles * 100) + '%'); await tick(); }
            }
        }
        result = cur;
        // before/after zoom on the centre
        const cmp = $('#upCmp'), cs = 260; cmp.width = cs * 2 + 8; cmp.height = cs; const k = cmp.getContext('2d');
        k.fillStyle = '#fff'; k.fillRect(0, 0, cmp.width, cmp.height);
        const fx = W / img.naturalWidth, sw = cs / fx, sx = img.naturalWidth / 2 - sw / 2, sy = img.naturalHeight / 2 - sw / 2;
        k.imageSmoothingEnabled = false; k.drawImage(img, sx, sy, sw, sw, 0, 0, cs, cs);
        k.imageSmoothingEnabled = true; k.drawImage(result, sx * fx, sy * fx, cs, cs, cs + 8, 0, cs, cs);
        k.fillStyle = 'rgba(0,0,0,.6)'; k.fillRect(0, cs - 26, 70, 26); k.fillRect(cs + 8, cs - 26, 70, 26); k.fillStyle = '#fff'; k.font = '600 13px Arial'; k.fillText('Before', 10, cs - 9); k.fillText('After', cs + 18, cs - 9);
        pv.innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + W + ' × ' + H + '</b><span>' + fmt(W * H / 1e6, 1) + ' MP · ' + (W / img.naturalWidth).toFixed(1) + '× larger</span></div><div class="t-stat"><b>' + ((performance.now() - t0) / 1000).toFixed(1) + ' s</b><span>' + step + ' enlarging steps</span></div></div>';
        msg((clamped ? 'Done at the largest size this device can safely make. ' : 'Done. ') + 'Choose a format and download.', clamped ? 't-warn' : 't-ok'); btn.disabled = false; $('#upSave').disabled = false;
    });
    $('#upSave').addEventListener('click', async () => {
        if (!result) return; const type = $('#upFmt').value, ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
        msg('Saving… very large pictures can take a while.');
        const blob = await canvasBlob(result, type, 0.92);
        if (!blob) return msg('This device could not save a picture this big. Try JPG, or a smaller target.', 't-warn');
        download(blob, baseName(file.name) + '-' + result.width + 'x' + result.height + '.' + ext); msg('Saved ' + kb(blob.size) + '.', 't-ok');
    });
})();
