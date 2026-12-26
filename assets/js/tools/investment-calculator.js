(function () {
    'use strict';
    const { $, num, inr, fmt, persist, download } = window.SIT;
    const form = $('#ivForm'); if (!form) return;
    const stat = (b, s, hl) => '<div class="t-stat' + (hl ? ' hl' : '') + '"><b>' + b + '</b><span>' + s + '</span></div>';
    let rows = [];
    function calc() {
        const k = form.elements.kind.value, g = n => num(form.elements[n].value), r = g('rate') / 100, yrs = Math.max(1, Math.min(40, Math.round(g('years'))));
        form.querySelectorAll('[data-k]').forEach(el => { el.hidden = !el.dataset.k.split(' ').includes(k); });
        rows = []; let inv = 0, val = 0;
        if (k === 'fd') {
            const P = g('amt'), n = +form.elements.comp.value; inv = P;
            for (let y = 1; y <= yrs; y++) { val = P * Math.pow(1 + r / n, n * y); rows.push([y, P, val]); }
        } else if (k === 'rd') {
            const R = g('amt'); // Indian banks: quarterly compounding on each monthly instalment
            for (let y = 1; y <= yrs; y++) { const N = y * 12; let m = 0; for (let i = 1; i <= N; i++) m += R * Math.pow(1 + r / 4, (N - i + 1) / 3); rows.push([y, R * N, m]); }
            inv = R * yrs * 12; val = rows[rows.length - 1][2];
        } else { // sip with yearly step-up, or lump sum
            const step = k === 'sip' ? g('step') / 100 : 0, i = Math.pow(1 + r, 1 / 12) - 1; let P = g('amt'); val = k === 'lump' ? P : 0; inv = k === 'lump' ? P : 0;
            for (let y = 1; y <= yrs; y++) { for (let m = 0; m < 12; m++) { if (k === 'sip') { val += P; inv += P; } val *= 1 + i; } rows.push([y, inv, val]); if (k === 'sip') P *= 1 + step; }
        }
        const infl = g('infl') / 100, real = val / Math.pow(1 + infl, yrs), gain = val - inv;
        const taxNote = k === 'fd' || k === 'rd' ? 'FD and RD interest is added to your income and taxed at your slab rate. TDS is cut above ₹50,000 interest a year (₹1 lakh for senior citizens).' : 'Equity mutual fund gains above ₹1.25 lakh a year are taxed at 12.5% if held over a year. Returns are not guaranteed.';
        $('#ivOut').innerHTML = '<div class="t-stats">' + stat(inr(val), 'value after ' + yrs + ' years', true) + stat(inr(inv), 'you put in') + stat(inr(gain), 'interest / gains') + stat(fmt(inv ? val / inv : 0, 2) + '×', 'growth') + stat(inr(real), 'in today\'s money at ' + g('infl') + '% inflation') + '</div><p class="t-note">' + taxNote + '</p>';
        chart(); table();
    }
    function chart() {
        const W = 640, H = 240, p = 46, max = Math.max(...rows.map(r => r[2]), 1), bw = (W - p - 10) / rows.length;
        const bars = rows.map((r, i) => { const x = p + i * bw + bw * 0.15, w = bw * 0.7, hv = (H - 34) * r[2] / max, hi = (H - 34) * r[1] / max; return '<rect x="' + x + '" y="' + (H - 20 - hv) + '" width="' + w + '" height="' + hv + '" class="iv-v"><title>Year ' + r[0] + ': ' + inr(r[2]) + '</title></rect><rect x="' + x + '" y="' + (H - 20 - hi) + '" width="' + w + '" height="' + hi + '" class="iv-i"/>' + (rows.length <= 15 || r[0] % 5 === 0 ? '<text x="' + (x + w / 2) + '" y="' + (H - 5) + '" font-size="11" text-anchor="middle" fill="#64748b">' + r[0] + '</text>' : ''); }).join('');
        const lab = [0, 0.5, 1].map(f => '<text x="' + (p - 6) + '" y="' + (H - 20 - (H - 34) * f + 4) + '" font-size="11" text-anchor="end" fill="#64748b">' + (max * f >= 1e7 ? fmt(max * f / 1e7, 1) + 'Cr' : max * f >= 1e5 ? fmt(max * f / 1e5, 1) + 'L' : fmt(max * f / 1e3, 0) + 'k') + '</text>').join('');
        $('#ivChart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Growth by year">' + lab + bars + '</svg><p class="t-note"><span class="iv-key sky"></span> Money you put in &nbsp; <span class="iv-key em"></span> Total value</p>';
    }
    function table() { $('#ivTable').innerHTML = '<div class="t-table-wrap"><table class="t-table t-items"><thead><tr><th>Year</th><th>Invested</th><th>Value</th><th>Gain</th></tr></thead><tbody>' + rows.map(r => '<tr><td data-l="Year">' + r[0] + '</td><td data-l="Invested">' + inr(r[1]) + '</td><td data-l="Value">' + inr(r[2]) + '</td><td data-l="Gain">' + inr(r[2] - r[1]) + '</td></tr>').join('') + '</tbody></table></div>'; }
    $('#ivCsv').addEventListener('click', () => download(new Blob(['Year,Invested,Value,Gain\n' + rows.map(r => [r[0], r[1].toFixed(0), r[2].toFixed(0), (r[2] - r[1]).toFixed(0)].join(',')).join('\n')], { type: 'text/csv' }), 'investment-growth.csv'));
    form.addEventListener('change', e => { if (e.target.name === 'kind') { const d = { fd: [100000, 7.1, 5], rd: [5000, 6.8, 5], sip: [5000, 12, 15], lump: [100000, 12, 10] }[form.elements.kind.value]; ['amt', 'rate', 'years'].forEach((n, i) => { form.elements[n].value = d[i]; }); $('#ivAmtL').textContent = { fd: 'Deposit (₹)', rd: 'Monthly deposit (₹)', sip: 'Monthly SIP (₹)', lump: 'One-time amount (₹)' }[form.elements.kind.value]; calc(); } });
    persist(form, 'invest'); form.addEventListener('input', calc);
    $('#ivAmtL').textContent = { fd: 'Deposit (₹)', rd: 'Monthly deposit (₹)', sip: 'Monthly SIP (₹)', lump: 'One-time amount (₹)' }[form.elements.kind.value];
    calc();
})();
