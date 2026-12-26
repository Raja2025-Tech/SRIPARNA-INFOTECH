(function () {
    'use strict';
    const { $, download, canvasBlob, loadImage, loadScript, persist, printDoc } = window.SIT;
    const form = $('#vcForm'); if (!form) return;
    const front = $('#vcFront'), back = $('#vcBack'), W = 1050, H = 600; let logo = null;
    const g = n => (form.elements[n] ? String(form.elements[n].value).trim() : '');
    const TH = { navy: ['#0b1f4d', '#1d4ed8', '#ffffff', '#0b1f4d'], teal: ['#064e4b', '#0d9488', '#ffffff', '#064e4b'], maroon: ['#4c0519', '#be123c', '#ffffff', '#4c0519'], black: ['#111827', '#f59e0b', '#ffffff', '#111827'], white: ['#ffffff', '#0066ff', '#0f172a', '#0f172a'] };
    const FONT = "Arial, 'Noto Sans Bengali', 'Nirmala UI', sans-serif";
    $('#vcLogo').addEventListener('change', async e => { const f = e.target.files[0]; try { logo = f ? await loadImage(f) : null; } catch (er) { logo = null; } draw(); });
    function vcard() { return ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + g('name'), g('org') && 'ORG:' + g('org'), g('title') && 'TITLE:' + g('title'), g('phone') && 'TEL;TYPE=CELL:' + g('phone'), g('phone2') && 'TEL;TYPE=WORK:' + g('phone2'), g('email') && 'EMAIL:' + g('email'), g('web') && 'URL:' + g('web'), g('addr') && 'ADR:;;' + g('addr').replace(/[;,]/g, ' ') + ';;;;', 'END:VCARD'].filter(Boolean).join('\n'); }
    function qr(x, X, Y, S, dark) {
        if (!window.qrcode) return; const q = window.qrcode(0, 'M'); q.addData(form.elements.qr.value === 'web' && g('web') ? g('web') : form.elements.qr.value === 'wa' && g('phone') ? 'https://wa.me/' + g('phone').replace(/\D/g, '').replace(/^(\d{10})$/, '91$1') : vcard(), 'Byte'); q.make();
        const n = q.getModuleCount(), c = S / (n + 2); x.fillStyle = '#fff'; x.fillRect(X, Y, S, S); x.fillStyle = dark;
        for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(Math.floor(X + (k + 1) * c), Math.floor(Y + (r + 1) * c), Math.ceil(c), Math.ceil(c));
    }
    function fit(x, t, size, weight, maxW) { let s = size; do { x.font = weight + ' ' + s + 'px ' + FONT; s -= 2; } while (x.measureText(t).width > maxW && s > 14); }
    function drawLogo(x, X, Y, maxW, maxH) { if (!logo) return 0; const k = Math.min(maxW / logo.naturalWidth, maxH / logo.naturalHeight); x.drawImage(logo, X, Y, logo.naturalWidth * k, logo.naturalHeight * k); return logo.naturalWidth * k; }
    function draw() {
        const [bg, acc, onBg, ink] = TH[g('theme')] || TH.navy, lay = g('layout'), hasQr = form.elements.qr.value !== 'none';
        let x = front.getContext('2d'); front.width = W; front.height = H; x.textBaseline = 'alphabetic';
        const lines = [[g('phone'), '\u260E'], [g('phone2'), '\u260E'], [g('email'), '\u2709'], [g('web'), '\u2316'], [g('addr'), '\u2302']].filter(l => l[0]);
        if (lay === 'band') {
            x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = bg; x.fillRect(0, 0, W * 0.36, H); x.fillStyle = acc; x.fillRect(W * 0.36, 0, 10, H);
            const lw = drawLogo(x, 40, 60, W * 0.36 - 80, 170); x.fillStyle = onBg; fit(x, g('org'), 40, '700', W * 0.36 - 70); x.fillText(g('org'), 40, lw ? 300 : 120);
            x.font = '400 22px ' + FONT; wrapText(x, g('tag'), 40, (lw ? 340 : 160), W * 0.36 - 70, 28);
            if (hasQr) qr(x, 40, H - 190, 150, bg);
            const L = W * 0.36 + 50; x.fillStyle = ink; fit(x, g('name'), 50, '800', W - L - 40); x.fillText(g('name'), L, 130); x.fillStyle = acc; x.font = '600 26px ' + FONT; x.fillText(g('title'), L, 172);
            x.fillStyle = '#334155'; let y = 250; lines.forEach(l => { x.fillStyle = acc; x.font = '26px ' + FONT; x.fillText(l[1], L, y); x.fillStyle = '#334155'; fit(x, l[0], 25, '400', W - L - 80); y = wrapText(x, l[0], L + 42, y, W - L - 80, 30) + 52; });
        } else {
            const center = lay === 'center'; x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = acc; x.fillRect(0, H - 14, W, 14);
            x.textAlign = center ? 'center' : 'left'; const X = center ? W / 2 : 60;
            if (center) { if (logo) { const k = Math.min(260 / logo.naturalWidth, 110 / logo.naturalHeight); x.drawImage(logo, W / 2 - logo.naturalWidth * k / 2, 40, logo.naturalWidth * k, logo.naturalHeight * k); } }
            else drawLogo(x, W - 300, 50, 240, 120);
            let y = center ? (logo ? 210 : 120) : 120;
            x.fillStyle = onBg; fit(x, g('name'), 54, '800', center ? W - 120 : W - 400); x.fillText(g('name'), X, y); y += 42;
            x.fillStyle = acc; x.font = '600 26px ' + FONT; x.fillText(g('title') + (g('title') && g('org') ? '  ·  ' : '') + g('org'), X, y); y += 60;
            x.fillStyle = onBg; x.globalAlpha = 0.92; const maxW = center ? W - 120 : W - (hasQr ? 300 : 120);
            lines.forEach(l => { fit(x, l[1] + '  ' + l[0], 25, '400', maxW); x.fillText(l[1] + '  ' + l[0], X, y); y += 40; }); x.globalAlpha = 1;
            if (hasQr && !center) qr(x, W - 220, H - 240, 170, bg);
        }
        x.textAlign = 'left';
        // back side
        const b = back.getContext('2d'); back.width = W; back.height = H; b.fillStyle = bg; b.fillRect(0, 0, W, H); b.textAlign = 'center';
        let by = H / 2; if (logo) { const k = Math.min(420 / logo.naturalWidth, 200 / logo.naturalHeight); b.drawImage(logo, W / 2 - logo.naturalWidth * k / 2, by - 150, logo.naturalWidth * k, logo.naturalHeight * k); by += 90; } else by -= 10;
        b.fillStyle = onBg; fit(b, g('org'), 58, '800', W - 120); b.fillText(g('org'), W / 2, by); b.fillStyle = acc; b.font = '500 26px ' + FONT; b.fillText(g('tag'), W / 2, by + 48);
        if (hasQr && lay === 'center') qr(b, W - 190, H - 190, 150, bg);
    }
    function wrapText(x, t, X, y, maxW, lh) { if (!t) return y; let line = ''; t.split(' ').forEach(w => { const tt = line ? line + ' ' + w : w; if (x.measureText(tt).width > maxW && line) { x.fillText(line, X, y); y += lh; line = w; } else line = tt; }); x.fillText(line, X, y); return y; }
    $('#vcPng').addEventListener('click', async () => { download(await canvasBlob(front, 'image/png'), 'visiting-card-front.png'); const b = await canvasBlob(back, 'image/png'); setTimeout(() => download(b, 'visiting-card-back.png'), 800); /* phones block two downloads at the same instant */ });
    $('#vcPrint').addEventListener('click', () => {
        const side = g('sheet'), img = (side === 'back' ? back : front).toDataURL('image/png'), cell = '<div class="c"><img src="' + img + '" alt=""></div>';
        printDoc('Visiting cards', '.g{display:grid;grid-template-columns:repeat(2,89mm);grid-auto-rows:51mm;gap:3mm;justify-content:center}.c{border:0.2mm dashed #aaa}.c img{width:100%;height:100%;display:block}', '<div class="g">' + cell.repeat(10) + '</div>', { margin: '10mm' });
    });
    loadScript('/assets/vendor/qrcode.min.js').then(draw);
    persist(form, 'vcard'); form.addEventListener('input', draw); draw();
})();
