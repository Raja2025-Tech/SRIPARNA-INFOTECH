(function () {
    'use strict';
    const { $, num, fmt, esc, persist, val } = window.SIT;
    const form = $('#pbForm'); if (!form) return;
    const DEV = [
        ['router', 'Wi-Fi router', 10, 1, true], ['ont', 'Fibre box (ONT/modem)', 8, 1, true],
        ['dvr4', 'CCTV DVR/NVR + 4 cameras', 40, 0], ['dvr8', 'CCTV DVR/NVR + 8 cameras', 70, 0],
        ['pc', 'Desktop PC + monitor', 150, 0], ['laptop', 'Laptop (charging)', 60, 0],
        ['printer', 'Printer (standby, occasional print)', 15, 0], ['bulb', 'LED bulb', 9, 0],
        ['fan', 'Ceiling fan', 70, 0], ['bldc', 'BLDC (energy-saving) fan', 30, 0], ['tv', 'LED TV 32"', 50, 0]
    ];
    const tb = $('#pbTable tbody');
    tb.innerHTML = DEV.map(d => '<tr><td>' + esc(d[1]) + '</td><td class="num"><input class="f-input" type="number" name="w_' + d[0] + '" value="' + d[2] + '" min="0" aria-label="Watts for ' + esc(d[1]) + '"></td><td class="num"><input class="f-input" type="number" name="n_' + d[0] + '" value="' + d[3] + '" min="0" max="50" aria-label="How many ' + esc(d[1]) + '"></td></tr>').join('');
    function run() {
        const hours = num(val(form, 'hours'), 2);
        let W = 0, net = 0, other = 0;
        DEV.forEach(d => { const w = num(val(form, 'w_' + d[0])) * num(val(form, 'n_' + d[0])); W += w; if (d[4]) net += w; else other += w; });
        const out = $('#pbOut');
        if (!W) { out.innerHTML = '<p class="t-note">Add at least one device.</p>'; return; }
        const va = [600, 800, 1100, 1500, 2000, 3000, 5000].find(v => v >= W / 0.6 * 1.25) || 5000;
        const sysV = W * hours > 2400 ? 24 : 12;
        const ah = W * hours / (sysV * 0.85 * 0.8);
        const batt = [7, 9, 12, 18, 26, 42, 65, 100, 150, 200].find(b => b >= ah);
        let rec, cls = 'good';
        if (other === 0 && net <= 30) rec = '<strong>12 V DC mini UPS for router</strong> — powers the router and fibre box directly, no inverter needed. A typical model runs about ' + Math.max(1, Math.round(24 / Math.max(net, 1))) + '–' + Math.round(48 / Math.max(net, 1)) + ' hours on ' + net + ' W.';
        else if (hours <= 0.25) rec = '<strong>' + va + ' VA computer UPS</strong> with its built-in battery — enough to save work and shut down safely.';
        else if (W * hours <= 100) rec = '<strong>' + va + ' VA UPS</strong> with an external ' + (batt || Math.ceil(ah)) + ' Ah battery, or a long-backup UPS model.';
        else { rec = '<strong>Inverter / home UPS of ' + va + ' VA</strong> with ' + (sysV === 24 ? 'two 12 V batteries (24 V system) of ' : 'a 12 V battery of ') + (batt ? batt : Math.ceil(ah)) + ' Ah' + (batt && batt >= 100 ? ' (tubular battery recommended)' : '') + '.'; }
        if (!batt) { cls = 'warn'; }
        out.innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + fmt(W, 0) + ' W</b><span>total load</span></div><div class="t-stat"><b>' + va + ' VA</b><span>UPS / inverter size</span></div><div class="t-stat"><b>' + (batt ? batt : '200+') + ' Ah</b><span>battery at ' + sysV + ' V</span></div><div class="t-stat"><b>' + fmt(W * hours / 1000, 2) + ' kWh</b><span>energy for ' + hours + ' h</span></div></div>' +
            '<p class="t-verdict ' + cls + '">Recommended</p><p class="t-sub">' + rec + '</p>' +
            (net && other ? '<ul class="t-list"><li><i class="fa-solid fa-lightbulb" aria-hidden="true"></i><span>Tip: put the router and fibre box on a separate DC mini UPS. Then Wi-Fi and CCTV mobile view keep working even if the big inverter is overloaded.</span></li></ul>' : '') +
            (!batt ? '<p class="t-warn">This needs a battery bank larger than 200 Ah. We plan these on site.</p>' : '') +
            '<p class="t-note">Uses 85% inverter efficiency and 80% usable battery. Old batteries give less backup. Fans and TVs use a lot, so keep only essentials on backup.</p>';
    }
    persist(form, 'power-backup');
    form.addEventListener('input', run); run();
})();
