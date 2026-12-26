(function () {
    'use strict';
    const { $, drop, loadImage, copy, esc } = window.SIT;
    const cv = $('#cpCanvas'); if (!cv) return;
    const x = cv.getContext('2d', { willReadFrequently: true });
    const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
    const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]; }
    function fromHsl(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0) * 255, f(8) * 255, f(4) * 255]; }
    const lum = c => { const v = c.map(u => { u /= 255; return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const contrast = (a, b) => { const A = lum(a), B = lum(b); return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05); };
    const sw = (c, label) => '<button type="button" class="cp-sw" data-c="' + c + '" style="background:' + c + '" title="' + c + '"><span>' + esc(label || c) + '</span></button>';
    function show(c) {
        const [r, g, b] = rgb(c), [h, s, l] = hsl(r, g, b), k = 1 - Math.max(r, g, b) / 255, cm = k === 1 ? [0, 0, 0] : [r, g, b].map(v => Math.round((1 - v / 255 - k) / (1 - k) * 100));
        $('#cpPick').value = c; $('#cpBig').style.background = c;
        const codes = [['HEX', c], ['RGB', 'rgb(' + r + ', ' + g + ', ' + b + ')'], ['HSL', 'hsl(' + h + ', ' + s + '%, ' + l + '%)'], ['CMYK (print)', cm.concat(Math.round(k * 100)).join(', ')]];
        $('#cpCodes').innerHTML = codes.map(([n, v]) => '<div class="cp-code"><span>' + n + '</span><code>' + v + '</code><button type="button" class="t-btn" data-copy="' + v + '"><i class="fa-solid fa-copy" aria-hidden="true"></i></button></div>').join('');
        const cw = contrast([r, g, b], [255, 255, 255]), cb = contrast([r, g, b], [0, 0, 0]);
        $('#cpContrast').innerHTML = '<p class="t-note">White text on it: <b>' + cw.toFixed(1) + ':1</b> ' + (cw >= 4.5 ? '✓ easy to read' : '✗ hard to read') + ' · Black text: <b>' + cb.toFixed(1) + ':1</b> ' + (cb >= 4.5 ? '✓' : '✗') + '</p>';
        const shades = [90, 75, 60, 45, 30, 15].map(L => hex(...fromHsl(h, s, L)));
        const harm = [[180, 'Opposite'], [30, 'Next to it'], [-30, 'Next to it'], [120, 'Triad'], [240, 'Triad']].map(([d, n]) => sw(hex(...fromHsl((h + d + 360) % 360, s, l)), n));
        $('#cpShades').innerHTML = shades.map(c2 => sw(c2)).join(''); $('#cpHarm').innerHTML = harm.join('');
    }
    document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy, b); const s = e.target.closest('.cp-sw'); if (s) show(s.dataset.c); });
    $('#cpPick').addEventListener('input', e => show(e.target.value.toUpperCase()));
    $('#cpHex').addEventListener('change', e => { const v = e.target.value.trim(); if (/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) show(hex(...rgb(v))); });
    let img = null;
    drop($('#cpDrop'), async files => {
        const f = files.find(f2 => /^image\//.test(f2.type)); if (!f) return; img = await loadImage(f);
        const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k); x.drawImage(img, 0, 0, cv.width, cv.height);
        $('#cpImgW').hidden = false; palette();
    });
    function palette() { // k-means on a sample
        const d = x.getImageData(0, 0, cv.width, cv.height).data, pts = []; const step = Math.max(1, Math.floor(d.length / 4 / 6000));
        for (let i = 0; i < d.length; i += 4 * step) if (d[i + 3] > 200) pts.push([d[i], d[i + 1], d[i + 2]]);
        if (pts.length < 6) return;
        let cs = Array.from({ length: 6 }, (_, i) => pts[Math.floor(i * pts.length / 6)].slice());
        for (let it = 0; it < 10; it++) { const acc = cs.map(() => [0, 0, 0, 0]); pts.forEach(p => { let bi = 0, bd = 1e9; cs.forEach((c, i) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < bd) { bd = dd; bi = i; } }); const a = acc[bi]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; }); cs = acc.map((a, i) => a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3], a[3]] : cs[i]); }
        cs.sort((a, b) => (b[3] || 0) - (a[3] || 0));
        $('#cpPal').innerHTML = cs.map(c => sw(hex(c[0], c[1], c[2]))).join('');
        show(hex(cs[0][0], cs[0][1], cs[0][2]));
    }
    function pickAt(e) { const r = cv.getBoundingClientRect(), px = Math.floor((e.clientX - r.left) * cv.width / r.width), py = Math.floor((e.clientY - r.top) * cv.height / r.height); const d = x.getImageData(Math.max(0, px - 1), Math.max(0, py - 1), 3, 3).data; let s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } return hex(s[0] / 9, s[1] / 9, s[2] / 9); }
    cv.style.cursor = 'crosshair'; cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', e => { if (img) show(pickAt(e)); cv.setPointerCapture(e.pointerId); cv._d = true; });
    cv.addEventListener('pointermove', e => { if (img && cv._d) show(pickAt(e)); });
    cv.addEventListener('pointerup', () => { cv._d = false; });
    if ('EyeDropper' in window) { $('#cpEye').hidden = false; $('#cpEye').addEventListener('click', async () => { try { const r = await new window.EyeDropper().open(); show(r.sRGBHex.toUpperCase()); } catch (e) {} }); }
    show('#0066FF');
})();
