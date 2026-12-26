(function () {
    'use strict';
    const { $, num, inr, fmt, persist } = window.SIT;
    const stat = (b, s, hl) => '<div class="t-stat' + (hl ? ' hl' : '') + '"><b>' + b + '</b><span>' + s + '</span></div>';
    const f1 = $('#pfPrice');
    if (f1) { const run = () => {
        const g = n => num(f1.elements[n].value), cost = g('cost'), pct = g('pct'), gst = g('gst'), base = f1.elements.base.value, round = f1.elements.round.value;
        let sp = base === 'margin' ? (pct >= 100 ? NaN : cost / (1 - pct / 100)) : cost * (1 + pct / 100);
        let withGst = sp * (1 + gst / 100);
        if (round !== '0') { const r = +round; let w = Math.ceil(withGst / r) * r - (r >= 10 ? 1 : 0); if (w < withGst) w += r; withGst = w; sp = withGst / (1 + gst / 100); }
        const profit = sp - cost;
        $('#pfPriceOut').innerHTML = isFinite(sp) ? '<div class="t-stats">' + stat(inr(withGst, 2), 'selling price with ' + gst + '% GST', true) + stat(inr(sp, 2), 'price before GST') + stat(inr(profit, 2), 'profit per piece') + stat(fmt(profit / sp * 100, 1) + '%', 'margin on price') + stat(fmt(profit / cost * 100, 1) + '%', 'markup on cost') + stat(inr(withGst - sp, 2), 'GST to pay') + '</div>' : '<p class="t-warn">Margin must be below 100%.</p>';
    }; persist(f1, 'pf1'); f1.addEventListener('input', run); run(); }
    const f2 = $('#pfDisc');
    if (f2) { const run = () => {
        const g = n => num(f2.elements[n].value), mrp = g('mrp'), d = g('disc'), cost = g('cost'), gst = g('gst'), qty = g('qty') || 1;
        const sale = mrp * (1 - d / 100), net = f2.elements.incl.checked ? sale / (1 + gst / 100) : sale, profit = net - cost;
        const before = (f2.elements.incl.checked ? mrp / (1 + gst / 100) : mrp) - cost, need = before > 0 && profit > 0 ? before / profit : null;
        $('#pfDiscOut').innerHTML = '<div class="t-stats">' + stat(inr(sale, 2), 'customer pays after ' + d + '% off', true) + stat(inr(profit, 2), 'your profit per piece') + stat(fmt(net ? profit / net * 100 : 0, 1) + '%', 'margin after discount') + stat(inr(profit * qty), 'profit on ' + qty + ' pieces') + '</div>' +
            (profit < 0 ? '<p class="t-verdict bad">Loss of ' + inr(-profit, 2) + ' per piece at this discount.</p>' : need ? '<p class="t-note">With the discount you must sell <b>' + fmt(need, 2) + '×</b> as many pieces to earn the same profit as at full price.</p>' : '') +
            '<p class="t-note">Highest discount without loss: <b>' + fmt(Math.max(0, (1 - cost * (f2.elements.incl.checked ? 1 + gst / 100 : 1) / mrp) * 100), 1) + '%</b>.</p>';
    }; persist(f2, 'pf2'); f2.addEventListener('input', run); run(); }
    const f3 = $('#pfBe');
    if (f3) { const run = () => {
        const g = n => num(f3.elements[n].value), fixed = g('fixed'), price = g('price'), unit = g('unit'), goal = g('goal');
        const per = price - unit; const be = per > 0 ? Math.ceil(fixed / per) : null, forGoal = per > 0 ? Math.ceil((fixed + goal) / per) : null;
        $('#pfBeOut').innerHTML = per > 0 ? '<div class="t-stats">' + stat(fmt(be, 0) + ' pcs', 'to cover monthly costs', true) + stat(fmt(be / 26, 1) + ' / day', 'over 26 working days') + stat(fmt(forGoal, 0) + ' pcs', 'to earn ' + inr(goal) + ' profit') + stat(inr(be * price), 'break-even sales') + '</div>' : '<p class="t-warn">Selling price must be above the cost per piece.</p>';
    }; persist(f3, 'pf3'); f3.addEventListener('input', run); run(); }
    const f4 = $('#pfConv');
    if (f4) { const run = () => { const m = num(f4.elements.mk.value), g = num(f4.elements.mg.value); $('#pfConvOut').innerHTML = '<div class="t-stats">' + stat(fmt(m / (100 + m) * 100, 2) + '%', m + '% markup = margin', true) + stat(g < 100 ? fmt(g / (100 - g) * 100, 2) + '%' : '—', g + '% margin = markup') + '</div><p class="t-note">Markup is profit ÷ cost. Margin is profit ÷ selling price. A 25% markup is only a 20% margin.</p>'; };
        persist(f4, 'pf4'); f4.addEventListener('input', run); run(); }
})();
