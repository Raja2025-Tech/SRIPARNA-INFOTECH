(function () {
    'use strict';
    const { $, $$, num, inr, fmt, persist, val, download } = window.SIT;
    const form = $('#emiForm'); if (!form) return;
    let mode = 'emi', schedule = [];
    const emi = (P, yr, n) => { const r = yr / 1200; return r ? P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : P / n; };
    function rateFor(P, m, n) { // monthly payment -> yearly reducing rate (bisection)
        let lo = 0, hi = 200;
        for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (emi(P, mid, n) > m) hi = mid; else lo = mid; }
        return (lo + hi) / 2;
    }
    function build(P, yr, n, m, pre, preM) {
        const rows = []; let bal = P, k = 0;
        while (bal > 0.5 && k < 1200) {
            k++; const i = bal * yr / 1200; let pr = Math.min(m - i, bal); bal -= pr;
            let extra = 0; if (pre > 0 && k === preM) { extra = Math.min(pre, bal); bal -= extra; }
            rows.push({ k, emi: pr + i, i, pr, extra, bal: Math.max(0, bal) });
        }
        return rows;
    }
    function run() {
        const P0 = Math.max(0, num(val(form, 'P'))), yr = Math.max(0, num(val(form, 'rate'))), n = Math.max(1, Math.round(num(val(form, 'n'), 12)));
        const fee = Math.max(0, num(val(form, 'fee'))), feeGst = fee * 0.18;
        $$('.emi-only', form).forEach(e => { e.hidden = mode !== 'emi'; });
        $('#emiCsv').hidden = mode === 'nce';
        $('#pLbl').textContent = mode === 'nce' ? 'Product price (₹)' : 'Loan amount (₹)';
        $('#rLbl').textContent = mode === 'flat' ? 'Flat interest rate (% per year)' : 'Interest rate (% per year)';
        $('#emiHead').textContent = { emi: 'Your EMI', nce: 'Real cost of "no-cost" EMI', flat: 'What the flat rate really means' }[mode];
        const out = $('#emiOut');
        if (mode === 'emi') {
            const P = Math.max(0, P0 - num(val(form, 'down')));
            const m = emi(P, yr, n), base = build(P, yr, n, m, 0, 0);
            const pre = Math.max(0, num(val(form, 'pre'))), preM = Math.max(1, Math.round(num(val(form, 'preM'), 6)));
            schedule = pre > 0 ? build(P, yr, n, m, pre, preM) : base;
            const interest = base.reduce((s, r) => s + r.i, 0), intAfter = schedule.reduce((s, r) => s + r.i, 0);
            const total = P + interest + fee + feeGst;
            const years = {};
            schedule.forEach(r => { const y = Math.ceil(r.k / 12); years[y] = years[y] || { p: 0, i: 0, bal: 0 }; years[y].p += r.pr + r.extra; years[y].i += r.i; years[y].bal = r.bal; });
            const intPct = P ? interest / (P + interest) * 100 : 0;
            out.innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + inr(m) + '</b><span>per month × ' + n + '</span></div><div class="t-stat"><b>' + inr(interest) + '</b><span>total interest</span></div><div class="t-stat"><b>' + inr(fee + feeGst) + '</b><span>fee incl. 18% GST</span></div><div class="t-stat"><b>' + inr(total) + '</b><span>total you pay</span></div></div>' +
                '<div class="t-split-bar" role="img" aria-label="Principal ' + fmt(100 - intPct, 0) + ' percent, interest ' + fmt(intPct, 0) + ' percent"><span style="width:' + (100 - intPct).toFixed(1) + '%"></span></div><p class="t-note">Principal ' + fmt(100 - intPct, 0) + '% · Interest ' + fmt(intPct, 0) + '% of what you repay.</p>' +
                (pre > 0 && preM < n ? '<p class="t-ok">A part payment of ' + inr(pre) + ' after month ' + preM + ' saves <strong>' + inr(interest - intAfter) + '</strong> interest and ends the loan <strong>' + (base.length - schedule.length) + ' months</strong> early (same EMI).</p>' : '') +
                '<div class="t-table-wrap"><table class="t-table"><thead><tr><th>Year</th><th class="num">Principal</th><th class="num">Interest</th><th class="num">Balance</th></tr></thead><tbody>' +
                Object.entries(years).map(([y, v]) => '<tr><td>Year ' + y + '</td><td class="num">' + inr(v.p) + '</td><td class="num">' + inr(v.i) + '</td><td class="num">' + inr(v.bal) + '</td></tr>').join('') + '</tbody></table></div>';
        } else if (mode === 'nce') {
            const P = P0, m = emi(P, yr, n), interest = m * n - P, gstInt = interest * 0.18, cash = Math.max(0, num(val(form, 'cash')));
            const extra = gstInt + fee + feeGst + cash, pct = P ? extra / P * 100 : 0;
            const verdict = pct < 1 ? ['good', 'Close to free — the extra cost is under 1% of the price.'] : pct < 4 ? ['warn', 'Not free: you pay about ' + fmt(pct, 1) + '% extra.'] : ['bad', 'Costly: you pay about ' + fmt(pct, 1) + '% extra compared with paying in full.'];
            out.innerHTML = '<p class="t-verdict ' + verdict[0] + '">' + verdict[1] + '</p>' +
                '<div class="t-stats"><div class="t-stat hl"><b>' + inr(P + extra) + '</b><span>real total cost</span></div><div class="t-stat"><b>' + inr(P / n) + '</b><span>shown EMI × ' + n + '</span></div><div class="t-stat"><b>' + inr(extra) + '</b><span>hidden extra</span></div></div>' +
                '<div class="t-table-wrap"><table class="t-table"><tbody>' +
                '<tr><td>Interest the bank charges (covered by the seller\'s discount)</td><td class="num">' + inr(interest) + '</td></tr>' +
                '<tr><td>18% GST on that interest — <strong>you pay this</strong></td><td class="num">' + inr(gstInt) + '</td></tr>' +
                '<tr><td>Processing fee + 18% GST</td><td class="num">' + inr(fee + feeGst) + '</td></tr>' +
                '<tr><td>Full-payment discount you give up</td><td class="num">' + inr(cash) + '</td></tr>' +
                '<tr class="best"><td><strong>Total hidden extra</strong></td><td class="num"><strong>' + inr(extra) + '</strong></td></tr></tbody></table></div>' +
                '<p class="t-note">The GST on interest is usually added to your card bill over the EMI months, not to the EMI shown at checkout.</p>';
            schedule = [];
        } else {
            const P = P0, flatInt = P * yr / 100 * n / 12, m = (P + flatInt) / n, real = rateFor(P, m, n);
            out.innerHTML = '<p class="t-verdict ' + (real > yr * 1.5 ? 'bad' : 'warn') + '">A ' + fmt(yr, 2) + '% flat rate is really about <strong>' + fmt(real, 1) + '% a year</strong>.</p>' +
                '<div class="t-stats"><div class="t-stat hl"><b>' + fmt(real, 1) + '%</b><span>real yearly rate (reducing)</span></div><div class="t-stat"><b>' + inr(m) + '</b><span>EMI × ' + n + '</span></div><div class="t-stat"><b>' + inr(flatInt) + '</b><span>total interest</span></div></div>' +
                '<p class="t-note">Compare the real rate with bank and card offers, which are quoted on a reducing balance.</p>';
            schedule = build(P, real, n, m, 0, 0);
        }
    }
    $('#emiCsv').addEventListener('click', () => {
        if (!schedule.length) return;
        const csv = 'Month,EMI,Principal,Interest,Part payment,Balance\n' + schedule.map(r => [r.k, r.emi.toFixed(2), r.pr.toFixed(2), r.i.toFixed(2), r.extra.toFixed(2), r.bal.toFixed(2)].join(',')).join('\n');
        download(new Blob([csv], { type: 'text/csv' }), 'emi-schedule.csv');
    });
    persist(form, 'emi2');
    form.addEventListener('input', run);
    document.querySelector('[role="tablist"]').addEventListener('tabchange', e => { mode = { 'tab-nce': 'nce', 'tab-flat': 'flat' }[e.detail.id] || 'emi'; run(); });
    run();
})();
