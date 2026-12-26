(function () {
    'use strict';
    const { $, esc, download, canvasBlob, loadImage, persist, event, copy } = window.SIT;
    const W = window.SIWISH, form = $('#gcForm'); if (!form || !W) return;
    const cv = $('#gcCanvas'), main = cv.getContext('2d'); let ctx = main;
    const FONTS = {
        en: { t: "700 italic {s}px Georgia, 'Times New Roman', serif", b: "{w} {s}px Georgia, 'Times New Roman', serif" },
        bn: { t: "700 {s}px 'SIT Serif Bengali', 'Noto Serif Bengali', 'Noto Sans Bengali', 'Nirmala UI', Vrinda, 'Bangla Sangam MN', 'Kohinoor Bangla', sans-serif", b: "{w} {s}px 'Noto Sans Bengali', 'Nirmala UI', Vrinda, 'Bangla Sangam MN', 'Kohinoor Bangla', sans-serif" },
        hi: { t: "700 {s}px 'SIT Serif Devanagari', 'Noto Serif Devanagari', 'Noto Sans Devanagari', 'Nirmala UI', Mangal, 'Kohinoor Devanagari', sans-serif", b: "{w} {s}px 'Noto Sans Devanagari', 'Nirmala UI', Mangal, 'Kohinoor Devanagari', sans-serif" }
    };
    const THEMES = {
        confetti: ['#fff7ed', '#fde68a', '#f97316', '#7c2d12', ['#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#a855f7']],
        hearts: ['#fff1f2', '#fecdd3', '#e11d48', '#881337', ['#fb7185', '#f43f5e', '#fda4af']],
        petals: ['#fdf2f8', '#fbcfe8', '#db2777', '#831843', ['#f9a8d4', '#f472b6', '#fde68a']],
        mandala: ['#fff7ed', '#fed7aa', '#c2410c', '#7c2d12', ['#dc2626', '#f59e0b', '#b45309']],
        lights: ['#1e1b4b', '#4c1d95', '#fbbf24', '#fef3c7', ['#fbbf24', '#f59e0b', '#fde68a', '#fb923c']],
        sparkle: ['#0f172a', '#1e3a8a', '#facc15', '#f8fafc', ['#facc15', '#e2e8f0', '#93c5fd']],
        crescent: ['#064e3b', '#065f46', '#fcd34d', '#ecfdf5', ['#fcd34d', '#a7f3d0', '#fef3c7']],
        snow: ['#0c4a6e', '#075985', '#f8fafc', '#f0f9ff', ['#ffffff', '#e0f2fe', '#fca5a5']],
        colors: ['#fdf4ff', '#e0f2fe', '#c026d3', '#4a044e', ['#ec4899', '#22c55e', '#facc15', '#3b82f6', '#f97316']],
        tricolor: ['#ffffff', '#f8fafc', '#1e3a8a', '#0f172a', ['#ff9933', '#138808', '#1e3a8a']]
    };
    let seed = 7, photo = null, logo = null, wishIdx = 0;
    /* Bengali and Hindi title fonts ship with the site, so cards look the same on every phone. */
    if (window.FontFace) [['SIT Serif Bengali', 'noto-serif-bengali-700'], ['SIT Serif Devanagari', 'noto-serif-devanagari-700']].forEach(([fam, file]) => {
        const f = new FontFace(fam, 'url(/assets/vendor/cardfonts/' + file + '.woff2)', { weight: '700' });
        f.load().then(ff => { document.fonts.add(ff); if (typeof draw === 'function') draw(); }).catch(() => {});
    });
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const lang = () => form.elements.lang.value, occ = () => $('#gcOcc').value;
    const sizes = { portrait: [1080, 1350], square: [1080, 1080], story: [1080, 1920], wide: [1600, 1000] };

    // occasion list
    $('#gcOcc').innerHTML = Object.entries(W).map(([k, o]) => '<option value="' + k + '">' + esc(o.label) + '</option>').join('');
    function fillWishes(keepText) {
        const o = W[occ()], list = o.w[lang()];
        $('#gcWishes').innerHTML = list.map((w, i) => '<button type="button" class="gc-wish' + (i === wishIdx ? ' on' : '') + '" data-i="' + i + '" lang="' + lang() + '">' + esc(w) + '</button>').join('');
        if (!keepText) { form.elements.msg.value = list[wishIdx % list.length]; form.elements.title.value = o.t[lang()]; $('#gcTheme').value = o.theme; }
    }
    $('#gcWishes').addEventListener('click', e => { const b = e.target.closest('.gc-wish'); if (!b) return; wishIdx = +b.dataset.i; fillWishes(); draw(); save(); });
    $('#gcOcc').addEventListener('change', () => { wishIdx = 0; fillWishes(); draw(); });
    form.addEventListener('change', e => { if (e.target.name === 'lang') { fillWishes(); draw(); } });
    $('#gcNext').addEventListener('click', () => { wishIdx = (wishIdx + 1) % W[occ()].w[lang()].length; fillWishes(); draw(); save(); });
    $('#gcShuffle').addEventListener('click', () => { seed = Math.floor(Math.random() * 1e6) + 1; form.elements.seed.value = seed; draw(); save(); });
    $('#gcPhoto').addEventListener('change', async e => { const f = e.target.files[0]; try { photo = f ? await loadImage(f) : null; } catch (er) { photo = null; } draw(); });
    $('#gcLogo').addEventListener('change', async e => { const f = e.target.files[0]; try { logo = f ? await loadImage(f) : null; } catch (er) { logo = null; } draw(); });
    $('#gcPhotoX').addEventListener('click', () => { photo = null; $('#gcPhoto').value = ''; draw(); });

    function wrap(text, maxW) {
        const out = [];
        String(text).split('\n').forEach(par => {
            let line = '';
            par.split(/\s+/).forEach(word => { const t = line ? line + ' ' + word : word; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t; });
            out.push(line);
        });
        return out;
    }
    function fitFont(tpl, text, maxW, start, min, weight) {
        let s = start; ctx.font = tpl.replace('{s}', s).replace('{w}', weight || 400);
        while (s > min && ctx.measureText(text).width > maxW) { s -= 4; ctx.font = tpl.replace('{s}', s).replace('{w}', weight || 400); }
        return s;
    }
    function decorate(th, w, h) {
        const [, , acc, , pal] = THEMES[th], R = Math.min(w, h);
        const edge = () => { const side = Math.floor(rnd() * 4), t = rnd(); return side === 0 ? [t * w, rnd() * h * 0.16] : side === 1 ? [t * w, h - rnd() * h * 0.16] : side === 2 ? [rnd() * w * 0.12, t * h] : [w - rnd() * w * 0.12, t * h]; };
        const col = () => pal[Math.floor(rnd() * pal.length)];
        ctx.save();
        if (th === 'confetti' || th === 'colors') {
            for (let i = 0; i < 140; i++) { const [x, y] = edge(); ctx.fillStyle = col(); ctx.globalAlpha = 0.85; ctx.save(); ctx.translate(x, y); ctx.rotate(rnd() * 6.3); if (rnd() < 0.5) ctx.fillRect(-R * 0.012, -R * 0.005, R * 0.024, R * 0.01); else { ctx.beginPath(); ctx.arc(0, 0, R * (0.005 + rnd() * 0.009), 0, 7); ctx.fill(); } ctx.restore(); }
            if (th === 'colors') for (let i = 0; i < 9; i++) { const [x, y] = edge(); const g = ctx.createRadialGradient(x, y, 0, x, y, R * 0.18); g.addColorStop(0, col() + 'aa'); g.addColorStop(1, col() + '00'); ctx.fillStyle = g; ctx.globalAlpha = 0.7; ctx.fillRect(x - R * 0.2, y - R * 0.2, R * 0.4, R * 0.4); }
        } else if (th === 'hearts' || th === 'petals') {
            for (let i = 0; i < 46; i++) {
                const [x, y] = edge(), s = R * (0.014 + rnd() * 0.03); ctx.fillStyle = col(); ctx.globalAlpha = 0.55 + rnd() * 0.4; ctx.save(); ctx.translate(x, y); ctx.rotate(rnd() * 6.3); ctx.beginPath();
                if (th === 'hearts') { ctx.moveTo(0, s * 0.35); ctx.bezierCurveTo(0, 0, -s, 0, -s, s * 0.45); ctx.bezierCurveTo(-s, s * 0.95, 0, s * 1.2, 0, s * 1.5); ctx.bezierCurveTo(0, s * 1.2, s, s * 0.95, s, s * 0.45); ctx.bezierCurveTo(s, 0, 0, 0, 0, s * 0.35); }
                else ctx.ellipse(0, 0, s, s * 0.45, 0, 0, 7);
                ctx.fill(); ctx.restore();
            }
        } else if (th === 'mandala') {
            [[0, 0], [w, 0], [0, h], [w, h]].forEach(([cx, cy]) => {
                for (let r = 5; r >= 1; r--) { ctx.strokeStyle = pal[r % pal.length]; ctx.globalAlpha = 0.5; ctx.lineWidth = R * 0.004; const rr = R * 0.07 * r; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.stroke(); const n = 8 + r * 4; for (let k = 0; k < n; k++) { const a = k / n * 6.283; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, R * 0.018, R * 0.008, a, 0, 7); ctx.fillStyle = pal[(r + k) % pal.length]; ctx.globalAlpha = 0.55; ctx.fill(); } }
            });
        } else if (th === 'lights' || th === 'sparkle' || th === 'snow') {
            if (th === 'lights') { const n = 9; for (let k = 0; k < n; k++) { const x = w * (k + 0.5) / n, y = h * 0.93 + Math.sin(k) * h * 0.01; const g = ctx.createRadialGradient(x, y - R * 0.04, 0, x, y - R * 0.04, R * 0.09); g.addColorStop(0, 'rgba(253,224,71,0.9)'); g.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = g; ctx.fillRect(x - R * 0.1, y - R * 0.14, R * 0.2, R * 0.2); ctx.globalAlpha = 1; ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(x, y, R * 0.04, R * 0.018, 0, 0, Math.PI); ctx.fill(); ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.ellipse(x, y - R * 0.028, R * 0.009, R * 0.022, 0, 0, 7); ctx.fill(); } }
            for (let i = 0; i < 90; i++) { const [x, y] = edge(), s = R * (0.003 + rnd() * 0.01); ctx.fillStyle = col(); ctx.globalAlpha = 0.5 + rnd() * 0.5; ctx.save(); ctx.translate(x, y); if (th === 'snow') { ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); } else { ctx.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? s * 0.35 : s * 1.6, a = k / 8 * 6.283; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); } ctx.restore(); }
        } else if (th === 'crescent') {
            ctx.globalAlpha = 0.95; ctx.fillStyle = acc; const cx = w * 0.84, cy = h * 0.12, r = R * 0.08; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(cx + r * 0.42, cy - r * 0.15, r * 0.88, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
            for (let i = 0; i < 60; i++) { const [x, y] = edge(); ctx.fillStyle = col(); ctx.globalAlpha = 0.4 + rnd() * 0.6; ctx.beginPath(); ctx.arc(x, y, R * (0.002 + rnd() * 0.005), 0, 7); ctx.fill(); }
        } else if (th === 'tricolor') {
            ctx.globalAlpha = 1; ctx.fillStyle = '#ff9933'; ctx.fillRect(0, 0, w, h * 0.06); ctx.fillStyle = '#138808'; ctx.fillRect(0, h * 0.94, w, h * 0.06);
            ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = R * 0.004; const cx = w / 2, cy = h * 0.115, r = R * 0.035; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke(); }
        }
        ctx.restore();
    }
    function draw() {
        const [w, h] = sizes[$('#gcSize').value]; cv.width = w; cv.height = h;
        const th = $('#gcTheme').value, [b1, b2, acc, fg] = THEMES[th], L = lang(), F = FONTS[L];
        seed = +form.elements.seed.value || 7;
        const g = ctx.createLinearGradient(0, 0, w * 0.4, h); g.addColorStop(0, b1); g.addColorStop(1, b2); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        decorate(th, w, h);
        // content goes on a layer first so it can be centred vertically
        const layer = document.createElement('canvas'); layer.width = w; layer.height = h; ctx = layer.getContext('2d');
        const biz = form.elements.biz.checked && (form.elements.shop.value.trim() || form.elements.phone.value.trim());
        const bandH = biz ? Math.round(h * 0.1) : 0, pad = w * 0.11, maxW = w - pad * 2;
        const top0 = h * (th === 'tricolor' ? 0.2 : 0.14); let y = top0;
        if (photo) {
            const r = Math.min(w, h) * 0.16, cx = w / 2, cy = y + r; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.closePath(); ctx.clip();
            const s = Math.max(2 * r / photo.naturalWidth, 2 * r / photo.naturalHeight); ctx.drawImage(photo, cx - photo.naturalWidth * s / 2, cy - photo.naturalHeight * s / 2, photo.naturalWidth * s, photo.naturalHeight * s); ctx.restore();
            ctx.strokeStyle = acc; ctx.lineWidth = Math.max(6, r * 0.06); ctx.beginPath(); ctx.arc(cx, cy, r + ctx.lineWidth / 2, 0, 7); ctx.stroke(); y = cy + r + h * 0.05;
        }
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        const title = form.elements.title.value.trim();
        if (title) {
            const ts = fitFont(F.t, title, maxW, Math.round(w * (L === 'en' ? 0.105 : 0.095)), 40);
            const tl = wrap(title, maxW); ctx.fillStyle = acc; ctx.shadowColor = 'rgba(0,0,0,0.12)'; ctx.shadowBlur = 12;
            tl.forEach(l => { y += ts * 1.05; ctx.fillText(l, w / 2, y); }); ctx.shadowBlur = 0; y += ts * 0.35;
            ctx.strokeStyle = acc; ctx.globalAlpha = 0.6; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2 - w * 0.12, y); ctx.lineTo(w / 2 + w * 0.12, y); ctx.stroke(); ctx.globalAlpha = 1; y += h * 0.04;
        }
        const name = form.elements.to.value.trim(), dear = { en: 'Dear ', bn: 'প্রিয় ', hi: 'प्रिय ' }[L];
        const bs = Math.round(w * 0.042); ctx.fillStyle = fg;
        if (name) { ctx.font = F.b.replace('{s}', Math.round(bs * 1.15)).replace('{w}', 700); y += bs * 1.2; ctx.fillText(dear + name + ',', w / 2, y); y += bs * 0.6; }
        const avail = h - bandH - y - h * 0.16; let ms = bs, lines;
        for (;;) { ctx.font = F.b.replace('{s}', ms).replace('{w}', 400); lines = wrap(form.elements.msg.value.trim(), maxW); if (lines.length * ms * 1.45 <= avail || ms < 22) break; ms -= 2; }
        lines.forEach(l => { y += ms * 1.45; ctx.fillText(l, w / 2, y); });
        const from = form.elements.from.value.trim();
        if (from) { ctx.font = F.b.replace('{s}', Math.round(bs * 1.0)).replace('{w}', 600); y += ms * 1.9; ctx.fillStyle = acc; ctx.fillText({ en: 'With love, ', bn: 'শুভেচ্ছান্তে, ', hi: 'शुभकामनाओं सहित, ' }[L] + from, w / 2, y); }
        ctx = main;
        const room = h - bandH - h * 0.08 - top0, used = y - top0 + h * 0.02, shift = Math.max(0, (room - used) / 2);
        ctx.drawImage(layer, 0, shift);
        if (biz) {
            const by = h - bandH; ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.fillRect(0, by, w, bandH);
            let tx = w * 0.06; if (logo) { const lh = bandH * 0.7, lw = lh * logo.naturalWidth / logo.naturalHeight; ctx.drawImage(logo, tx, by + bandH * 0.15, lw, lh); tx += lw + w * 0.03; }
            ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = "700 " + Math.round(bandH * 0.3) + "px Arial, 'Noto Sans Bengali', 'Nirmala UI', sans-serif"; ctx.fillText(form.elements.shop.value.trim(), tx, by + bandH * 0.44, w - tx - w * 0.04);
            ctx.font = "400 " + Math.round(bandH * 0.22) + "px Arial, 'Noto Sans Bengali', 'Nirmala UI', sans-serif"; ctx.fillStyle = '#cbd5e1'; ctx.fillText([form.elements.phone.value.trim(), form.elements.addr.value.trim()].filter(Boolean).join('  ·  '), tx, by + bandH * 0.78, w - tx - w * 0.04);
        }
    }
    const save = () => form._sit && form._sit.save();
    form.addEventListener('input', () => { $('#gcBizW').hidden = !form.elements.biz.checked; draw(); });
    form.addEventListener('change', () => { $('#gcBizW').hidden = !form.elements.biz.checked; draw(); });
    const text = () => [form.elements.title.value, form.elements.to.value ? ({ en: 'Dear ', bn: 'প্রিয় ', hi: 'प्रिय ' }[lang()] + form.elements.to.value + ',') : '', form.elements.msg.value, form.elements.from.value ? '— ' + form.elements.from.value : ''].filter(Boolean).join('\n');
    const fname = () => 'greeting-' + occ() + '.png';
    $('#gcSave').addEventListener('click', async () => { download(await canvasBlob(cv, 'image/png'), fname()); event('greeting_card', { occasion: occ(), lang: lang() }); });
    $('#gcSaveJpg').addEventListener('click', async () => download(await canvasBlob(cv, 'image/jpeg', 0.92), fname().replace('.png', '.jpg')));
    $('#gcCopy').addEventListener('click', e => copy(text(), e.currentTarget));
    $('#gcShare').addEventListener('click', async () => {
        const blob = await canvasBlob(cv, 'image/png'), file = new File([blob], fname(), { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: text() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        download(blob, fname()); window.open('https://wa.me/?text=' + encodeURIComponent(text()), '_blank', 'noopener');
        $('#gcMsg').textContent = 'The card was saved to your device. Attach it in WhatsApp; the wish text is filled in for you.';
    });
    persist(form, 'greeting');
    if (!form.elements.msg.value) fillWishes(); else fillWishes(true);
    $('#gcBizW').hidden = !form.elements.biz.checked;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    draw();
})();
