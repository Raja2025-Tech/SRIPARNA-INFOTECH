(function () {
    'use strict';
    const { $, kb, esc, drop, copy } = window.SIT;
    const out = $('#fhOut'); if (!out) return;
    const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
    // MD5 for older download pages (SubtleCrypto has none). Compact RFC 1321 implementation.
    function md5(buf) {
        const k = [], s = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]; for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
        const b = new Uint8Array(buf), n = b.length, L = (((n + 8) >>> 6) + 1) * 16, w = new Uint32Array(L);
        for (let i = 0; i < n; i++) w[i >> 2] |= b[i] << ((i % 4) * 8); w[n >> 2] |= 0x80 << ((n % 4) * 8); w[L - 2] = (n * 8) >>> 0; w[L - 1] = Math.floor(n / 536870912);
        let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
        for (let j = 0; j < L; j += 16) { let A = a0, B = b0, C = c0, D = d0;
            for (let i = 0; i < 64; i++) { let F, g; if (i < 16) { F = (B & C) | (~B & D); g = i; } else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; } else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
                F = (F + A + k[i] + w[j + g]) >>> 0; A = D; D = C; C = B; const r = s[(i >> 4) * 4 + (i % 4)]; B = (B + ((F << r) | (F >>> (32 - r)))) >>> 0; }
            a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0; }
        return [a0, b0, c0, d0].map(v => [0, 8, 16, 24].map(t => ((v >>> t) & 255).toString(16).padStart(2, '0')).join('')).join('');
    }
    let last = {};
    drop($('#fhDrop'), async files => {
        const f = files[0]; out.innerHTML = '<p class="t-note">Reading ' + esc(f.name) + '…</p>';
        const buf = await f.arrayBuffer(); last = {};
        for (const a of ['SHA-256', 'SHA-1', 'SHA-512']) last[a] = hex(await crypto.subtle.digest(a, buf));
        if (f.size < 200 * 1048576) last.MD5 = md5(buf);
        out.innerHTML = '<p class="t-note">' + esc(f.name) + ' · ' + kb(f.size) + '</p>' + Object.entries(last).map(([a, h]) => '<div class="cp-code"><span>' + a + '</span><code>' + h + '</code><button type="button" class="t-btn" data-copy="' + h + '" aria-label="Copy ' + a + '"><i class="fa-solid fa-copy" aria-hidden="true"></i></button></div>').join('');
        compare();
    });
    out.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy, b); });
    function compare() {
        const v = $('#fhCmp').value.trim().toLowerCase().replace(/\s/g, ''), r = $('#fhRes'); if (!v || !Object.keys(last).length) { r.innerHTML = ''; return; }
        const hit = Object.entries(last).find(([, h]) => h === v);
        r.innerHTML = hit ? '<p class="t-verdict good">Match (' + hit[0] + '). The file is genuine and not damaged.</p>' : '<p class="t-verdict bad">No match. The file may be incomplete, changed or a fake. Download it again from the official site.</p>';
    }
    $('#fhCmp').addEventListener('input', compare);
})();
