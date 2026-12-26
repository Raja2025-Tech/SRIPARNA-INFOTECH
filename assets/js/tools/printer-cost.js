(function () {
    'use strict';
    const { $, num, inr, fmt, esc, persist, val } = window.SIT;
    const form = $('#pcForm'); if (!form) return;
    function run() {
        const g = n => Math.max(0, num(val(form, n)));
        const pages = Math.max(1, g('pages')), cPct = Math.min(100, g('color')) / 100, years = Math.max(1, g('years'));
        const P = [
            { n: 'Ink tank', price: g('tP'), b: g('tB') / Math.max(1, g('tBy')), c: g('tC') / Math.max(1, g('tCy')) },
            { n: 'Cartridge inkjet', price: g('cP'), b: g('cB') / Math.max(1, g('cBy')), c: g('cC') / Math.max(1, g('cCy')) },
            { n: 'Laser (B&W)', price: g('lP'), b: g('lB') / Math.max(1, g('lBy')), c: null }
        ];
        const total = years * 12 * pages;
        P.forEach(p => {
            p.cpp = p.c === null ? p.b : p.b * (1 - cPct) + p.c * cPct;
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
            '</ul><p class="t-note">Counts ink/toner only. Paper, electricity and servicing are the same for all and not included.</p>';
    }
    persist(form, 'printer-cost');
    form.addEventListener('input', run); run();
})();
