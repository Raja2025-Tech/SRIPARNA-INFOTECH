(function () {
    'use strict';
    const { $, num, fmt } = window.SIT;
    if (!$('#pcBox')) return;
    const r = (v, d) => isFinite(v) ? fmt(v, d === undefined ? 2 : d) : '—';
    const C = {
        a: () => { const p = num($('#a1').value), x = num($('#a2').value); return '<b>' + r(p / 100 * x) + '</b> is ' + r(p) + '% of ' + r(x); },
        b: () => { const x = num($('#b1').value), y = num($('#b2').value); return r(x) + ' is <b>' + r(x / y * 100) + '%</b> of ' + r(y); },
        c: () => { const o = num($('#c1').value), n = num($('#c2').value), ch = (n - o) / Math.abs(o) * 100; return (ch >= 0 ? 'Increase' : 'Decrease') + ' of <b>' + r(Math.abs(ch)) + '%</b> (' + r(n - o) + ')'; },
        d: () => { const x = num($('#d1').value), p = num($('#d2').value); return 'Up: <b>' + r(x * (1 + p / 100)) + '</b> · Down: <b>' + r(x * (1 - p / 100)) + '</b>'; },
        e: () => { const v = num($('#e1').value), p = num($('#e2').value); return 'Original value before ' + r(p) + '% was added: <b>' + r(v / (1 + p / 100)) + '</b>'; },
        m: () => { const got = num($('#m1').value), tot = num($('#m2').value), pct = got / tot * 100; const g = pct >= 90 ? 'AA / O' : pct >= 80 ? 'A+' : pct >= 60 ? 'A / First division' : pct >= 45 ? 'B / Second division' : pct >= 30 ? 'C / Pass' : 'Below pass'; return '<b>' + r(pct) + '%</b> · ' + g + ' (usual WB / CBSE style; check your board)'; },
        g: () => { const c = num($('#g1').value), s = $('#g2').value; const v = s === 'cbse' ? c * 9.5 : s === 'wbut' ? (c - 0.75) * 10 : s === 'mu' ? 7.1 * c + 11 : c * 10; return '<b>' + r(Math.min(100, v)) + '%</b> by the ' + $('#g2').selectedOptions[0].text + ' formula'; }
    };
    function run() { Object.entries(C).forEach(([k, f]) => { $('#o' + k).innerHTML = f(); }); }
    $('#pcBox').addEventListener('input', run); run();
})();
