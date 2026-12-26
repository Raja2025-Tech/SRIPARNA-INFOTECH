(function () {
    'use strict';
    const { $, num, inr, fmt, esc, persist, val } = window.SIT;
    const form = $('#pcForm'); if (!form) return;
    function run() {
        const g = n => Math.max(0, num(val(form, n)));
        const pages = Math.max(1, g('pages')), cPct = Math.min(100, g('color')) / 100, years = Math.max(1, g('years')), paper = g('paper');
        const P = [
            { n: 'Ink tank', price: g('tP'), b: g('tB') / Math.max(1, g('tBy')), c: g('tC') / Math.max(1, g('tCy')) },
            { n: 'Cartridge inkjet', price: g('cP'), b: g('cB') / Math.max(1, g('cBy')), c: g('cC') / Math.max(1, g('cCy')) },
            { n: 'Laser (B&W)', price: g('lP'), b: g('lB') / Math.max(1, g('lBy')), c: null }
        ];
        const total = years * 12 * pages;
        P.forEach(p => {
            p.cpp = (p.c === null ? p.b : p.b * (1 - cPct) + p.c * cPct) + paper;
            p.run = p.cpp * total; p.all = p.price + p.run; p.monthly = p.cpp * pages;
        });
        const usable = cPct > 0 ? P.filter(p => p.c !== null) : P;
        const best = usable.reduce((a, b) => b.all < a.all ? b : a);
        const rows = P.map(p => '<tr' + (p === best ? ' class="best"' : '') + '><td><strong>' + esc(p.n) + '</strong>' + (p === best ? ' <span class="t-badge amb">cheapest</span>' : '') + (p.c === null && cPct > 0 ? '<br><small class="t-note">cannot print colour</small>' : '') + '</td><td class="num">' + inr(p.cpp, 2) + '</td><td class="num">' + inr(p.monthly) + '</td><td class="num">' + inr(p.all) + '</td></tr>').join('');
        const cart = P[1], tank = P[0];
        const save = cart.all - tank.all;
        const be = tank.cpp < cart.cpp ? (tank.price - cart.price) / ((cart.cpp - tank.cpp) * pages) : Infinity;
        $('#pcOut').innerHTML = '<p class="t-verdict good">' + esc(best.n) + ' is cheapest for ' + fmt(pages, 0) + ' pages a month over ' + years + ' year' + (years > 1 ? 's' : '') + '.</p>' +
            '<div class="t-table-wrap"><table class="t-table"><thead><tr><th>Printer</th><th class="num">Per page</th><th class="num">Per month</th><th class="num">' + years + '-year total</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
            '<ul class="t-list">' +
            (save > 0 ? '<li><i class="fa-solid fa-piggy-bank" aria-hidden="true"></i><span>An ink tank saves about <strong>' + inr(save) + '</strong> over a cartridge printer in ' + years + ' year' + (years > 1 ? 's' : '') + (isFinite(be) && be > 0 ? ', and pays back the higher price in about <strong>' + Math.ceil(be) + ' month' + (Math.ceil(be) > 1 ? 's' : '') + '</strong>' : '') + '.</span></li>' : '') +
            '<li><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>Cartridge and ink tank heads can dry out if unused for weeks. Print a page every week, or choose laser for occasional black-and-white printing.</span></li>' +
            '</ul><p class="t-note">Counts ink/toner' + (paper ? ' and paper' : '') + '. Electricity and servicing are not included.</p>';
        chart(P, pages, years * 12, cPct);
    }
    function chart(P, pages, months, cPct) {
        const W = 640, H = 240, L = 56, B = 28, cols = ['#0066FF', '#7C4DFF', '#00A86B'];
        const pts = P.map(p => Array.from({ length: months + 1 }, (_, m) => p.price + p.cpp * pages * m));
        const max = Math.max(...pts.flat()) * 1.05 || 1;
        const x = m => L + (W - L - 10) * m / months, y = v => H - B - (H - B - 10) * v / max;
        const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => max * t);
        const yl = ticks.map(v => '<line x1="' + L + '" x2="' + (W - 10) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="rgba(15,23,42,0.08)"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="#64748B">' + (v >= 1000 ? '₹' + Math.round(v / 1000) + 'k' : '₹' + Math.round(v)) + '</text>').join('');
        const xl = Array.from({ length: Math.floor(months / 12) + 1 }, (_, i) => '<text x="' + x(i * 12) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#64748B">' + (i ? i + 'y' : 'now') + '</text>').join('');
        const lines = pts.map((ps, i) => (P[i].c === null && cPct > 0) ? '' : '<polyline fill="none" stroke="' + cols[i] + '" stroke-width="3" stroke-linejoin="round" points="' + ps.map((v, m) => x(m).toFixed(1) + ',' + y(v).toFixed(1)).join(' ') + '"/>').join('');
        const legend = P.map((p, i) => '<span class="t-badge" style="background:transparent;color:' + cols[i] + '">● ' + esc(p.n) + '</span>').join(' ');
        $('#pcChart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Cumulative cost of each printer over time">' + yl + xl + lines + '</svg><p class="t-note">' + legend + '</p>';
    }
    persist(form, 'printer-cost');
    form.addEventListener('input', run); run();
})();
