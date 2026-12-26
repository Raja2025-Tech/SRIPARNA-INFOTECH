(function () {
    'use strict';
    const { $, $$, num, esc, download, persist, val, event } = window.SIT;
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
                const v = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + g('vcName'), g('vcOrg') && 'ORG:' + g('vcOrg'), g('vcTel') && 'TEL;TYPE=CELL:' + g('vcTel'), g('vcMail') && 'EMAIL:' + g('vcMail'), 'END:VCARD'].filter(Boolean).join('\n');
                return { s: v, title: g('vcName'), sub: g('vcOrg') || g('vcTel'), head: 'Scan to save contact' };
            }
            default: { if (!g('txt')) return { err: 'Type some text.' }; return { s: g('txt'), title: '', sub: '', head: 'Scan me' }; }
        }
    }
    let cur = null;
    function draw(canvas, size, data, ec, col) {
        const q = qrcode(0, ec); q.addData(data, 'Byte'); q.make();
        const n = q.getModuleCount(), quiet = 4, cell = Math.floor(size / (n + quiet * 2)) || 1, dim = cell * (n + quiet * 2);
        canvas.width = canvas.height = dim;
        const x = canvas.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, dim, dim); x.fillStyle = col;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
        return n;
    }
    function run() {
        const t = val(form, 'type');
        $$('[data-for]', form).forEach(g => { g.hidden = g.dataset.for !== t; });
        const p = payload();
        if (p.err) { cur = null; const x = cv.getContext('2d'); x.fillStyle = '#F1F5F9'; x.fillRect(0, 0, cv.width, cv.height); $('#qrInfo').textContent = p.err; return; }
        try {
            const n = draw(cv, 560, p.s, val(form, 'qec'), val(form, 'qcol'));
            cur = p; $('#qrInfo').textContent = 'Ready · ' + n + '×' + n + ' modules. Scan it once with your phone to check.';
        } catch (e) { cur = null; $('#qrInfo').textContent = 'Too much text for one QR code. Shorten it.'; }
    }
    persist(form, 'qr');
    form.addEventListener('input', run);
    $('#qrDl').addEventListener('click', () => {
        if (!cur) return;
        const c = document.createElement('canvas'); draw(c, num(val(form, 'qsize'), 1024), cur.s, val(form, 'qec'), val(form, 'qcol'));
        c.toBlob(b => download(b, 'qr-' + val(form, 'type') + '.png'), 'image/png');
    });
    $('#qrPrint').addEventListener('click', () => {
        if (!cur) return;
        const c = document.createElement('canvas'); draw(c, 900, cur.s, val(form, 'qec'), val(form, 'qcol'));
        const w = window.open('', '_blank'); if (!w) { $('#qrInfo').textContent = 'Allow pop-ups for this site to print the card.'; return; }
        w.document.write('<!DOCTYPE html><html><head><title>QR card</title><style>@page{size:A5;margin:12mm}body{font-family:Arial,sans-serif;text-align:center;color:#0b1220}.c{border:3px solid #0b1220;border-radius:18px;padding:22px 18px;max-width:115mm;margin:0 auto}h1{font-size:22pt;margin:4px 0 6px}h2{font-size:13pt;font-weight:600;margin:0 0 14px}img{width:85mm;height:85mm}p{font-size:12pt;margin:10px 0 0;word-break:break-all}</style></head><body><div class="c"><h2>' + esc(cur.head) + '</h2><img src="' + c.toDataURL() + '" alt=""><h1>' + esc(cur.title) + '</h1><p>' + esc(cur.sub) + '</p></div><script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>');
        w.document.close(); event('tool_print', { tool: 'qr' });
    });
    run();
})();
