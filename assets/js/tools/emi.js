(function () {
    'use strict';
    const { $, num, inr, fmt, persist, val } = window.SIT;
    const form = $('#emiForm'); if (!form) return;
    let mode = 'emi';
    const emi = (P, yr, n) => { const r = yr / 1200; return r ? P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : P / n; };
    function run() {
        const P0 = Math.max(0, num(val(form, 'P'))), yr = Math.max(0, num(val(form, 'rate'))), n = Math.max(1, num(val(form, 'n'), 6));
        const fee = Math.max(0, num(val(form, 'fee'))), feeGst = fee * 0.18;
        $('#pLbl').textContent = mode === 'emi' ? 'Loan amount (₹)' : 'Product price (₹)';
        $('#emiHead').textContent = mode === 'emi' ? 'Your EMI' : 'Real cost of "no-cost" EMI';
        if (mode === 'emi') {
            const P = Math.max(0, P0 - num(val(form, 'down')));
            const m = emi(P, yr, n), interest = m * n - P, total = m * n + fee + feeGst;
            let bal = P, rows = '';
            for (let y = 1; y <= Math.ceil(n / 12); y++) {
                let pi = 0, ii = 0;
                for (let k = 0; k < 12 && (y - 1) * 12 + k < n; k++) { const i = bal * yr / 1200; ii += i; pi += m - i; bal -= m - i; }
                rows += '<tr><td>Year ' + y + '</td><td class="num">' + inr(pi) + '</td><td class="num">' + inr(ii) + '</td><td class="num">' + inr(Math.max(0, bal)) + '</td></tr>';
            }
            $('#emiOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + inr(m) + '</b><span>per month × ' + n + '</span></div><div class="t-stat"><b>' + inr(interest) + '</b><span>total interest</span></div><div class="t-stat"><b>' + inr(fee + feeGst) + '</b><span>fee incl. 18% GST</span></div><div class="t-stat"><b>' + inr(total) + '</b><span>total you pay</span></div></div>' +
                '<p class="t-note">You pay ' + fmt((total / Math.max(1, P) - 1) * 100, 1) + '% more than the loan amount.</p>' +
                '<div class="t-table-wrap"><table class="t-table"><thead><tr><th>Year</th><th class="num">Principal</th><th class="num">Interest</th><th class="num">Balance</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
        } else {
            const P = P0, m = emi(P, yr, n), interest = m * n - P, gstInt = interest * 0.18, cash = Math.max(0, num(val(form, 'cash')));
            const extra = gstInt + fee + feeGst + cash;
            const pct = P ? extra / P * 100 : 0;
            const verdict = pct < 1 ? ['good', 'Close to free — the extra cost is under 1% of the price.'] : pct < 4 ? ['warn', 'Not free: you pay about ' + fmt(pct, 1) + '% extra.'] : ['bad', 'Costly: you pay about ' + fmt(pct, 1) + '% extra compared with paying in full.'];
            $('#emiOut').innerHTML = '<p class="t-verdict ' + verdict[0] + '">' + verdict[1] + '</p>' +
                '<div class="t-stats"><div class="t-stat hl"><b>' + inr(P + extra) + '</b><span>real total cost</span></div><div class="t-stat"><b>' + inr(P / n) + '</b><span>shown EMI × ' + n + '</span></div><div class="t-stat"><b>' + inr(extra) + '</b><span>hidden extra</span></div></div>' +
                '<div class="t-table-wrap"><table class="t-table"><tbody>' +
                '<tr><td>Interest the bank charges (covered by the seller\'s discount)</td><td class="num">' + inr(interest) + '</td></tr>' +
                '<tr><td>18% GST on that interest — <strong>you pay this</strong></td><td class="num">' + inr(gstInt) + '</td></tr>' +
                '<tr><td>Processing fee + 18% GST</td><td class="num">' + inr(fee + feeGst) + '</td></tr>' +
                '<tr><td>Full-payment discount you give up</td><td class="num">' + inr(cash) + '</td></tr>' +
                '<tr class="best"><td><strong>Total hidden extra</strong></td><td class="num"><strong>' + inr(extra) + '</strong></td></tr></tbody></table></div>' +
                '<p class="t-note">The GST on interest is usually added to your card bill in the first months, not to the EMI shown at checkout.</p>';
        }
    }
    persist(form, 'emi');
    form.addEventListener('input', run);
    document.querySelector('[role="tablist"]').addEventListener('tabchange', e => { mode = e.detail.id === 'tab-nce' ? 'nce' : 'emi'; run(); });
    run();
})();
