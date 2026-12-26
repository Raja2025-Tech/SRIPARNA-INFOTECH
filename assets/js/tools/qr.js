(function () {
    'use strict';
    const { $, $$, num, esc, download, persist, val, event, drop, loadImage } = window.SIT;
    let logo = null;
    const form = $('#qrForm'); if (!form || !window.qrcode) return;
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const cv = $('#qrCanvas');
    const wesc = s => String(s).replace(/([\\;,:"])/g, '\\$1');
    const phone = s => { const d = String(s).replace(/\D/g, ''); return d.length === 10 ? '91' + d : d.replace(/^0+/, ''); };
    function payload() {
        const t = val(form, 'type'), g = n => (val(form, n) || '').trim();
        switch (t) {
            case 'upi': {
                const id = g('upiId');
                if (!/^[\w.\-]{2,}@[a-zA-Z][\w.\-]{1,}$/.test(id)) return { err: 'Enter a UPI ID like yourname@okaxis.' };
                let s = 'upi://pay?pa=' + id + '&pn=' + encodeURIComponent(g('upiName') || id) + '&cu=INR';
                if (num(g('upiAmt')) > 0) s += '&am=' + num(g('upiAmt')).toFixed(2);
                if (g('upiNote')) s += '&tn=' + encodeURIComponent(g('upiNote'));
                return { s, title: g('upiName') || 'Scan & Pay', sub: 'UPI ID: ' + id + (num(g('upiAmt')) > 0 ? ' · ₹' + num(g('upiAmt')).toFixed(2) : ''), head: 'Scan & Pay with any UPI app' };
            }
            case 'wifi': {
                if (!g('ssid')) return { err: 'Enter the Wi-Fi name.' };
                const sec = val(form, 'wsec');
                return { s: 'WIFI:T:' + sec + ';S:' + wesc(g('ssid')) + ';' + (sec !== 'nopass' ? 'P:' + wesc(val(form, 'wpass')) + ';' : '') + (val(form, 'whid') ? 'H:true;' : '') + ';', title: 'Free Wi-Fi', sub: 'Network: ' + g('ssid'), head: 'Scan to join Wi-Fi' };
            }
            case 'wa': { const n = phone(g('waNum')); if (n.length < 10) return { err: 'Enter the WhatsApp number.' }; return { s: 'https://wa.me/' + n + (g('waMsg') ? '?text=' + encodeURIComponent(g('waMsg')) : ''), title: 'Chat with us', sub: '+' + n, head: 'Scan to chat on WhatsApp' }; }
            case 'url': { const u = g('url'); if (!u) return { err: 'Enter a link.' }; return { s: /^[a-z]+:/i.test(u) ? u : 'https://' + u, title: 'Visit us', sub: u, head: 'Scan to open' }; }
            case 'tel': { const n = g('tel').replace(/[^\d+]/g, ''); if (n.length < 6) return { err: 'Enter the phone number.' }; return { s: 'tel:' + n, title: 'Call us', sub: n, head: 'Scan to call' }; }
            case 'vcard': {
                if (!g('vcName')) return { err: 'Enter a name.' };
                const ve = x => x.replace(/([\\;,])/g, '\\$1');
                const v = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + ve(g('vcName')) + ';;;;', 'FN:' + ve(g('vcName')), g('vcOrg') && 'ORG:' + ve(g('vcOrg')), g('vcTel') && 'TEL;TYPE=CELL:' + g('vcTel').replace(/[^\d+]/g, ''), g('vcMail') && 'EMAIL:' + g('vcMail'), 'END:VCARD'].filter(Boolean).join('\n');
                return { s: v, title: g('vcName'), sub: g('vcOrg') || g('vcTel'), head: 'Scan to save contact' };
            }
            default: { if (!g('txt')) return { err: 'Type some text.' }; return { s: g('txt'), title: '', sub: '', head: 'Scan me' }; }
        }
    }
    let cur = null;
    function matrix(data) {
        const q = qrcode(0, logo ? 'H' : val(form, 'qec')); q.addData(data, 'Byte'); q.make();
        return q;
    }
    function draw(canvas, size, data) {
        const q = matrix(data), col = val(form, 'qcol'), bg = val(form, 'qbg'), round = val(form, 'qstyle') === 'round', cap = (val(form, 'qcap') || '').trim();
        const n = q.getModuleCount(), quiet = 4, cell = Math.max(1, Math.floor(size / (n + quiet * 2))), dim = cell * (n + quiet * 2);
        const capH = cap ? Math.round(dim * 0.12) : 0;
        canvas.width = dim; canvas.height = dim + capH;
        const x = canvas.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, dim, dim + capH); x.fillStyle = col;
        const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) {
            const px = (c + quiet) * cell, py = (r + quiet) * cell;
            if (round && !finder(r, c)) { x.beginPath(); x.arc(px + cell / 2, py + cell / 2, cell * 0.46, 0, Math.PI * 2); x.fill(); } else x.fillRect(px, py, cell, cell);
        }
        if (logo) {
            const ls = Math.round(n * cell * 0.22), lx = (dim - ls) / 2, pad = Math.round(cell * 0.8);
            x.fillStyle = bg; x.fillRect(lx - pad, lx - pad, ls + pad * 2, ls + pad * 2);
            const k = Math.min(ls / logo.naturalWidth, ls / logo.naturalHeight), w = logo.naturalWidth * k, h = logo.naturalHeight * k;
            x.drawImage(logo, lx + (ls - w) / 2, lx + (ls - h) / 2, w, h);
        }
        if (cap) { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 ' + Math.round(capH * 0.55) + 'px Arial, sans-serif'; x.fillText(cap, dim / 2, dim + capH * 0.35, dim - cell * 4); }
        return n;
    }
    function svg(data) {
        const q = matrix(data), n = q.getModuleCount(), quiet = 4, N = n + quiet * 2, col = val(form, 'qcol'), bg = val(form, 'qbg');
        let d = '';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + N + ' ' + N + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="' + bg + '"/><path d="' + d + '" fill="' + col + '"/></svg>';
    }
    function run() {
        const t = val(form, 'type');
        $$('[data-for]', form).forEach(g => { g.hidden = g.dataset.for !== t; });
        const p = payload();
        if (p.err) { cur = null; const x = cv.getContext('2d'); x.fillStyle = '#F1F5F9'; x.fillRect(0, 0, cv.width, cv.height); $('#qrInfo').textContent = p.err; return; }
        try {
            const n = draw(cv, 560, p.s);
            const lum = h => { const v = parseInt(String(h).slice(1), 16), c = [v >> 16, (v >> 8) & 255, v & 255].map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
            const lf = lum(val(form, 'qcol')), lb = lum(val(form, 'qbg')), ratio = (Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05);
            const warn = lf > lb ? ' Light code on a dark background: many phone cameras cannot read this. Swap the colours.' : ratio < 4 ? ' The two colours are too close; some phones will not scan it. Use a darker code colour.' : '';
            cur = p; $('#qrInfo').textContent = (warn ? '⚠' + warn : 'Ready · ' + n + '×' + n + ' modules' + (logo ? ' · with logo' : '') + '. Scan it once with your phone to check.'); $('#qrSvg').disabled = !!logo || val(form, 'qstyle') === 'round';
        } catch (e) { cur = null; $('#qrInfo').textContent = 'Too much text for one QR code. Shorten it.'; }
    }
    drop($('#qLogoDrop'), async files => { try { logo = await loadImage(files[0]); $('#qLogoInfo').textContent = files[0].name; $('#qLogoRm').hidden = false; run(); } catch (e) { $('#qLogoInfo').textContent = e.message; } });
    $('#qLogoRm').addEventListener('click', () => { logo = null; $('#qLogoRm').hidden = true; $('#qLogoInfo').textContent = 'PNG or JPG · error correction is set to Highest automatically'; run(); });
    $('#qrSvg').addEventListener('click', () => { if (!cur) return; download(new Blob([svg(cur.s)], { type: 'image/svg+xml' }), 'qr-' + val(form, 'type') + '.svg'); });
    persist(form, 'qr');
    form.addEventListener('input', run);
    $('#qrDl').addEventListener('click', () => {
        if (!cur) return;
        const c = document.createElement('canvas'); draw(c, num(val(form, 'qsize'), 1024), cur.s);
        c.toBlob(b => download(b, 'qr-' + val(form, 'type') + '.png'), 'image/png');
    });
    $('#qrPrint').addEventListener('click', () => {
        if (!cur) return;
        const c = document.createElement('canvas'); draw(c, 900, cur.s);
        window.SIT.openHtml('<!DOCTYPE html><html><head><title>QR card</title><style>@page{size:A5;margin:12mm}body{font-family:Arial,sans-serif;text-align:center;color:#0b1220}.c{border:3px solid #0b1220;border-radius:18px;padding:22px 18px;max-width:115mm;margin:0 auto}h1{font-size:22pt;margin:4px 0 6px}h2{font-size:13pt;font-weight:600;margin:0 0 14px}img{width:85mm;height:85mm}p{font-size:12pt;margin:10px 0 0;word-break:break-all}</style></head><body><div class="c"><h2>' + esc(cur.head) + '</h2><img src="' + c.toDataURL() + '" alt=""><h1>' + esc(cur.title) + '</h1><p>' + esc(cur.sub) + '</p></div><script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>'); event('tool_print', { tool: 'qr' });
    });
    run();
})();
