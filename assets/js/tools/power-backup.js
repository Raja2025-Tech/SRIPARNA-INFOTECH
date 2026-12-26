(function () {
    'use strict';
    const { $, num, fmt, esc, persist, val } = window.SIT;
    const form = $('#pbForm'); if (!form) return;
    const DEF = [
        ['Wi-Fi router', 10, 1, 'net'], ['Fibre box (ONT/modem)', 8, 1, 'net'],
        ['CCTV DVR/NVR + 4 cameras', 40, 0], ['CCTV DVR/NVR + 8 cameras', 70, 0],
        ['Desktop PC + monitor', 150, 0], ['Laptop (charging)', 60, 0],
        ['Printer (standby)', 15, 0], ['LED bulb', 9, 0], ['LED tube light', 20, 0],
        ['Ceiling fan', 70, 0], ['BLDC (energy-saving) fan', 30, 0], ['LED TV 32"', 50, 0], ['Set-top box', 15, 0]
    ];
    let rows = DEF.map(d => ({ n: d[0], w: d[1], q: d[2], net: d[3] === 'net' }));
    let mode = 'size';
    const DOD = { lead: 0.5, smf: 0.6, li: 0.9 };
    const tb = $('#pbTable tbody');
    const draw = () => {
        tb.innerHTML = rows.map((r, i) => '<tr data-i="' + i + '"><td data-l="Device">' + (r.custom ? '<input class="f-input" data-k="n" value="' + esc(r.n) + '" aria-label="Device name">' : esc(r.n)) + '</td>' +
            '<td class="num" data-l="Watts"><input class="f-input" type="number" data-k="w" value="' + r.w + '" min="0" aria-label="Watts for ' + esc(r.n) + '" inputmode="numeric"></td>' +
            '<td class="num" data-l="How many"><input class="f-input" type="number" data-k="q" value="' + r.q + '" min="0" max="50" aria-label="How many ' + esc(r.n) + '" inputmode="numeric"></td>' +
            '<td>' + (r.custom ? '<button type="button" class="t-btn small" data-rm aria-label="Remove"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>' : '') + '</td></tr>').join('');
    };
    tb.addEventListener('input', e => { const tr = e.target.closest('tr'), k = e.target.dataset.k; if (!tr || !k) return; rows[+tr.dataset.i][k] = k === 'n' ? e.target.value : num(e.target.value); e.stopPropagation(); run(); form._sit.save(); });
    tb.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; rows.splice(+b.closest('tr').dataset.i, 1); draw(); run(); form._sit.save(); });
    $('#pbAdd').addEventListener('click', () => { rows.push({ n: 'My device', w: 50, q: 1, custom: true }); draw(); tb.querySelector('tr:last-child input').select(); run(); form._sit.save(); });

    function run() {
        const chem = val(form, 'chem'), dod = DOD[chem], health = num(val(form, 'age'), 1);
        let W = 0, net = 0, other = 0;
        rows.forEach(r => { const w = num(r.w) * num(r.q); W += w; if (r.net) net += w; else other += w; });
        const out = $('#pbOut');
        $('#pbHead').textContent = mode === 'size' ? 'Backup you need' : 'Backup you will get';
        if (!W) { out.innerHTML = '<p class="t-note">Add at least one device.</p>'; return; }
        const va = [600, 800, 1100, 1500, 2000, 3000, 5000].find(v => v >= W / 0.6 * 1.25) || 5000;
        const stats = a => '<div class="t-stats">' + a.map((x, i) => '<div class="t-stat' + (i ? '' : ' hl') + '"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>').join('') + '</div>';
        if (mode === 'run') {
            const n = num(val(form, 'myN'), 1), ah = num(val(form, 'myAh'), 150), wh = ah * 12 * n * dod * health * 0.85;
            const h = wh / W;
            const hh = h >= 1 ? Math.floor(h) + ' h ' + Math.round((h % 1) * 60) + ' min' : Math.round(h * 60) + ' min';
            out.innerHTML = stats([[hh, 'backup at ' + fmt(W, 0) + ' W'], [fmt(wh, 0) + ' Wh', 'usable energy'], [va + ' VA', 'inverter size needed']]) +
                '<p class="t-note">Turning off ' + (other > 100 ? 'fans and TV' : 'non-essential loads') + ' stretches it. With only the router and fibre box on, it would run about ' + (net ? fmt(wh / net, 0) + ' hours' : '—') + '.</p>' +
                (va > 600 && n === 1 && W > 700 ? '<p class="t-warn">This load is high for a single-battery inverter. Check the inverter\'s VA rating.</p>' : '');
            return;
        }
        const hours = num(val(form, 'hours'), 2);
        const sysV = W * hours > 2400 ? 24 : 12;
        const ah = W * hours / (sysV * 0.85 * dod * health);
        const batt = [7, 9, 12, 18, 26, 42, 65, 100, 120, 150, 180, 200, 220].find(b => b >= ah);
        let rec;
        if (other === 0 && net <= 30) rec = '<strong>12 V DC mini UPS for router</strong> — powers the router and fibre box directly, no inverter needed. Choose one with ' + Math.ceil(net * hours * 1.3) + ' Wh or more and the right plugs for both devices.';
        else if (hours <= 0.25) rec = '<strong>' + va + ' VA computer UPS</strong> with its built-in battery — enough to save work and shut down safely.';
        else if (W * hours <= 100) rec = '<strong>' + va + ' VA UPS</strong> with an external ' + (batt || Math.ceil(ah)) + ' Ah battery, or a long-backup UPS model.';
        else rec = '<strong>Inverter / home UPS of ' + va + ' VA</strong> with ' + (sysV === 24 ? 'two 12 V batteries (24 V system) of ' : 'a 12 V battery of ') + (batt ? batt : Math.ceil(ah)) + ' Ah' + (chem === 'lead' && batt >= 100 ? ' (tubular recommended)' : chem === 'li' ? ' (lithium)' : '') + '.';
        out.innerHTML = stats([[fmt(W, 0) + ' W', 'total load'], [va + ' VA', 'UPS / inverter size'], [(batt ? batt : '220+') + ' Ah', 'battery at ' + sysV + ' V'], [fmt(W * hours / 1000, 2) + ' kWh', 'energy for ' + hours + ' h']]) +
            '<p class="t-verdict ' + (batt ? 'good' : 'warn') + '">Recommended</p><p class="t-sub">' + rec + '</p>' +
            (net && other ? '<ul class="t-list"><li><i class="fa-solid fa-lightbulb" aria-hidden="true"></i><span>Put the router and fibre box on a separate DC mini UPS. Then Wi-Fi and CCTV mobile view keep working even if the big inverter trips or runs out.</span></li></ul>' : '') +
            (!batt ? '<p class="t-warn">This needs a battery bank larger than 220 Ah. We plan these on site.</p>' : '') +
            '<p class="t-note">Uses 85% inverter efficiency and ' + Math.round(dod * 100) + '% usable depth for this battery type' + (health < 1 ? ', reduced for an older battery' : '') + '. Fans and TVs use a lot, so keep only essentials on backup.</p>';
    }
    persist(form, 'power-backup2', () => rows, x => { if (Array.isArray(x) && x.length) rows = x; });
    form.addEventListener('input', run);
    form.querySelector('[role="tablist"]').addEventListener('tabchange', e => { mode = e.detail.id === 'tab-run' ? 'run' : 'size'; run(); });
    draw(); run();
})();
