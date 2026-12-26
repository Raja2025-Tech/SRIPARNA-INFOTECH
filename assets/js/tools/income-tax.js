/* Income tax, FY 2026-27 (AY 2027-28), resident individuals.
   New regime (default): 0-4L nil, 4-8 5%, 8-12 10%, 12-16 15%, 16-20 20%, 20-24 25%, >24 30%;
   standard deduction 75,000; rebate u/s 87A up to 60,000 when taxable income <= 12L, with marginal relief.
   Old regime: 2.5L/5L/10L slabs (3L / 5L exemption for 60+ / 80+); standard deduction 50,000;
   rebate up to 12,500 when taxable income <= 5L. Surcharge from 50L; cess 4%. */
(function () {
    'use strict';
    const { $, num, inr, fmt, persist } = window.SIT;
    const form = $('#itForm'); if (!form) return;
    const slab = (inc, S) => { let t = 0, prev = 0; for (const [lim, r] of S) { if (inc > prev) t += (Math.min(inc, lim) - prev) * r; prev = lim; } return t; };
    const NEW = [[4e5, 0], [8e5, .05], [12e5, .10], [16e5, .15], [20e5, .20], [24e5, .25], [Infinity, .30]];
    const oldS = age => [[age === 80 ? 5e5 : age === 60 ? 3e5 : 2.5e5, 0], [5e5, .05], [10e5, .20], [Infinity, .30]];
    function sur(inc, tax, isNew) { const r = inc > 5e7 ? (isNew ? .25 : .37) : inc > 2e7 ? .25 : inc > 1e7 ? .15 : inc > 5e6 ? .10 : 0; return tax * r; }
    function compute(isNew) {
        const g = n => num(form.elements[n].value), sal = g('sal'), other = g('other'), salaried = form.elements.salaried.checked && sal > 0, age = +form.elements.age.value;
        const std = salaried ? Math.min(sal, isNew ? 75000 : 50000) : 0, empNps = Math.min(g('empnps'), sal * (isNew ? 0.14 : 0.10));
        let ded = std + empNps, items = [['Standard deduction', std], ['Employer NPS 80CCD(2)', empNps]];
        if (!isNew) {
            const d = [['HRA exemption', g('hra')], ['Professional tax', Math.min(g('ptax'), 2500)], ['80C (PF, LIC, PPF, ELSS…)', Math.min(g('c80'), 150000)], ['80D health insurance', Math.min(g('d80'), age ? 100000 : 75000)], ['Home loan interest 24(b)', Math.min(g('hl'), 200000)], ['NPS 80CCD(1B)', Math.min(g('nps'), 50000)], ['Other deductions', g('oth')]];
            d.forEach(x => { ded += x[1]; items.push(x); });
        }
        const gross = sal + other, taxable = Math.max(0, Math.round((gross - ded) / 10) * 10);
        let tax = slab(taxable, isNew ? NEW : oldS(age)), rebate = 0;
        if (isNew) { if (taxable <= 12e5) rebate = Math.min(tax, 60000); else if (tax > taxable - 12e5) rebate = tax - (taxable - 12e5); }
        else if (taxable <= 5e5) rebate = Math.min(tax, 12500);
        tax -= rebate; const s = sur(taxable, tax, isNew), cess = (tax + s) * 0.04, total = Math.round(tax + s + cess);
        return { taxable, ded, items: items.filter(x => x[1] > 0), slabTax: tax + rebate, rebate, s, cess, total, gross };
    }
    const stat = (b, t, hl) => '<div class="t-stat' + (hl ? ' hl' : '') + '"><b>' + b + '</b><span>' + t + '</span></div>';
    function block(r, name) {
        return '<h3>' + name + '</h3><div class="t-table-wrap"><table class="t-table"><tbody>' +
            '<tr><td>Gross income</td><td>' + inr(r.gross) + '</td></tr>' + r.items.map(x => '<tr><td>– ' + x[0] + '</td><td>' + inr(x[1]) + '</td></tr>').join('') +
            '<tr><td><b>Taxable income</b></td><td><b>' + inr(r.taxable) + '</b></td></tr><tr><td>Tax on slabs</td><td>' + inr(r.slabTax) + '</td></tr>' +
            (r.rebate ? '<tr><td>– Rebate 87A</td><td>' + inr(r.rebate) + '</td></tr>' : '') + (r.s ? '<tr><td>+ Surcharge</td><td>' + inr(r.s) + '</td></tr>' : '') +
            '<tr><td>+ Health & education cess 4%</td><td>' + inr(r.cess) + '</td></tr><tr><td><b>Total tax</b></td><td><b>' + inr(r.total) + '</b></td></tr></tbody></table></div>';
    }
    function run() {
        $('#itOldW').hidden = false;
        const n = compute(true), o = compute(false), best = n.total <= o.total ? 'new' : 'old', save = Math.abs(n.total - o.total);
        $('#itOut').innerHTML = '<div class="t-stats">' + stat(inr(n.total), 'new regime', best === 'new') + stat(inr(o.total), 'old regime', best === 'old') + stat(inr(Math.min(n.total, o.total) / 12), 'per month (lower option)') + stat(fmt(n.gross ? Math.min(n.total, o.total) / n.gross * 100 : 0, 1) + '%', 'of your income') + '</div>' +
            '<p class="t-verdict good">' + (save < 1 ? 'Both regimes give the same tax.' : 'The ' + best + ' regime saves you ' + inr(save) + ' this year.') + '</p>' + block(n, 'New regime') + block(o, 'Old regime') +
            '<p class="t-note">Estimate for resident individuals, FY 2026-27. Special-rate income like capital gains, and marginal relief on surcharge, are not included. Check with a tax professional before filing.</p>';
    }
    persist(form, 'itax'); form.addEventListener('input', run); run();
})();
