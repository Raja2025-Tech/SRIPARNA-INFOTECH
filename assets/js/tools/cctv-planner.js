/* CCTV System Planner: turns a few answers into a full bill of materials. */
(function () {
    'use strict';
    const { $, num, fmt, esc, openWa, copy, persist, val, event } = window.SIT;
    const M = window.SICCTV;
    const form = $('#cctvForm'), out = $('#cctvOut');
    if (!form) return;

    const PRESETS = {
        home:      { outdoor: 2, indoor: 2, floors: 2, cableAvg: 20, tip: 'Cover the main gate, the road in front and the back door first. Inside, the staircase catches anyone moving between floors.' },
        shop:      { outdoor: 1, indoor: 3, floors: 1, cableAvg: 15, tip: 'Put one camera right above the cash counter facing the customer side, one covering the whole floor and one at the shutter outside.' },
        office:    { outdoor: 1, indoor: 5, floors: 1, cableAvg: 25, tip: 'Cover the entry door, reception, work area and any room with records or cash. Avoid pointing cameras into washrooms or private cabins.' },
        godown:    { outdoor: 4, indoor: 4, floors: 1, cableAvg: 40, tip: 'Cover every gate and loading point and the boundary wall corners. Long aisles need cameras at both ends. Long cable runs suit an IP system.' },
        school:    { outdoor: 2, indoor: 8, floors: 2, cableAvg: 30, tip: 'Cover gates, corridors, staircases and classrooms. Many schools also keep the office and the play area under watch.' },
        apartment: { outdoor: 4, indoor: 6, floors: 4, cableAvg: 35, tip: 'Cover the main gate, parking, lift lobby on each floor, staircases and the roof door. Put the recorder in a locked room with the router.' }
    };

    const AREAS = { 'Main gate': 'out', 'Road / front': 'out', 'Parking': 'out', 'Backyard': 'out', 'Roof / terrace': 'out', 'Boundary corner': 'out', 'Loading point': 'out', 'Staircase': 'in', 'Lobby / hall': 'in', 'Cash counter': 'in', 'Shop floor': 'in', 'Room': 'in', 'Corridor': 'in', 'Godown aisle': 'in', 'Classroom': 'in', 'Lift lobby': 'in', 'Other': 'in' };
    const AREA_PRESET = {
        home: [['Main gate', 6, 15], ['Road / front', 12, 15], ['Backyard', 8, 25], ['Staircase', 4, 12]],
        shop: [['Cash counter', 3, 8], ['Shop floor', 8, 10], ['Road / front', 10, 12]],
        office: [['Main gate', 5, 20], ['Lobby / hall', 8, 15], ['Room', 6, 25], ['Room', 6, 30], ['Corridor', 12, 20], ['Cash counter', 3, 18]],
        godown: [['Main gate', 8, 40], ['Loading point', 12, 45], ['Boundary corner', 20, 60], ['Boundary corner', 20, 60], ['Godown aisle', 15, 30], ['Godown aisle', 15, 35], ['Godown aisle', 15, 40], ['Room', 6, 20]],
        school: [['Main gate', 8, 30], ['Road / front', 15, 30], ['Corridor', 15, 20], ['Corridor', 15, 30], ['Staircase', 4, 25], ['Classroom', 7, 20], ['Classroom', 7, 25], ['Classroom', 7, 30], ['Classroom', 7, 35], ['Room', 6, 15]],
        apartment: [['Main gate', 8, 30], ['Parking', 20, 35], ['Parking', 20, 45], ['Roof / terrace', 10, 50], ['Lift lobby', 5, 15], ['Lift lobby', 5, 20], ['Lift lobby', 5, 25], ['Lift lobby', 5, 30], ['Staircase', 4, 20], ['Staircase', 4, 35]]
    };
    let mode = 'simple', areas = [];
    const lens = w => w <= 5 ? '2.8 mm (wide)' : w <= 10 ? '3.6 mm' : w <= 20 ? '6 mm' : 'varifocal 2.8–12 mm';
    const tbody = $('#areaTable tbody');
    function presetAreas(place) { areas = (AREA_PRESET[place] || []).map(a => ({ n: a[0], w: AREAS[a[0]] || 'in', m: a[1], c: a[2] })); }
    function drawAreas() {
        tbody.innerHTML = areas.map((a, i) => '<tr data-i="' + i + '"><td data-l="Area"><select class="f-select" data-k="n" aria-label="Area ' + (i + 1) + '">' + Object.keys(AREAS).map(n => '<option' + (n === a.n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></td>' +
            '<td data-l="Where"><select class="f-select" data-k="w" aria-label="Indoor or outdoor"><option value="out"' + (a.w === 'out' ? ' selected' : '') + '>Outdoor</option><option value="in"' + (a.w === 'in' ? ' selected' : '') + '>Indoor</option></select></td>' +
            '<td data-l="Width (m)"><input class="f-input" type="number" data-k="m" value="' + a.m + '" min="1" max="100" aria-label="Width to see in metres" inputmode="numeric"></td>' +
            '<td data-l="Cable (m)"><input class="f-input" type="number" data-k="c" value="' + a.c + '" min="1" max="300" aria-label="Cable run in metres" inputmode="numeric"></td>' +
            '<td><button type="button" class="t-btn small" data-rm aria-label="Remove area ' + (i + 1) + '"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></td></tr>').join('');
    }
    tbody.addEventListener('input', e => {
        const tr = e.target.closest('tr'), k = e.target.dataset.k; if (!tr || !k) return;
        const a = areas[+tr.dataset.i];
        if (k === 'n') { a.n = e.target.value; a.w = AREAS[a.n] || a.w; drawAreas(); } else a[k] = k === 'w' ? e.target.value : num(e.target.value);
        e.stopPropagation(); run(); form._sit.save();
    });
    tbody.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; areas.splice(+b.closest('tr').dataset.i, 1); drawAreas(); run(); form._sit.save(); });
    $('#areaAdd').addEventListener('click', () => { areas.push({ n: 'Room', w: 'in', m: 6, c: 20 }); drawAreas(); run(); form._sit.save(); });
    form.querySelector('[role="tablist"]').addEventListener('tabchange', e => { mode = e.detail.id === 'tab-areas' ? 'areas' : 'simple'; if (mode === 'areas' && !areas.length) { presetAreas(val(form, 'place')); drawAreas(); } run(); form._sit.save(); });

    let lastPlace = val(form, 'place');
    function applyPreset(place) {
        const p = PRESETS[place]; if (!p) return;
        ['outdoor', 'indoor', 'floors', 'cableAvg'].forEach(k => { form.elements[k].value = p[k]; });
        presetAreas(place); drawAreas();
    }

    function plan() {
        const place = val(form, 'place');
        const byArea = mode === 'areas';
        const outdoor = byArea ? areas.filter(a => a.w === 'out').length : Math.max(0, Math.round(num(val(form, 'outdoor'))));
        const indoor = byArea ? areas.filter(a => a.w === 'in').length : Math.max(0, Math.round(num(val(form, 'indoor'))));
        const total = outdoor + indoor;
        const ip = val(form, 'sys') === 'ip';
        const mp = num(val(form, 'res'), 2);
        const days = num(val(form, 'days'), 30);
        const duty = num(val(form, 'rec'), 1);
        const backupH = num(val(form, 'backup'), 0);
        const floors = num(val(form, 'floors'), 1);
        const avg = Math.max(5, num(val(form, 'cableAvg'), 20));
        const colour = val(form, 'colour'), audio = val(form, 'audio'), mobile = val(form, 'mobile'), monitor = val(form, 'monitor');

        if (total === 0) { out.innerHTML = '<p class="t-warn">Add at least one indoor or outdoor camera to see your plan.</p>'; return null; }
        if (total > 64) { out.innerHTML = '<p class="t-warn">For more than 64 cameras we plan the system on site. Please call or WhatsApp us.</p>'; return null; }

        const ch = M.channels(total);
        const spare = ch - total;
        const st = M.storage([{ mp, count: total }], 'h265', days, duty);
        const disk = st.disk;
        const diskDays = disk ? M.daysOn(disk, st.perDayGB) : 0;
        const cableM = byArea ? Math.ceil(areas.reduce((t, a) => t + Math.max(1, a.c), 0) * 1.1 / 10) * 10
            : Math.ceil(total * (avg + (floors - 1) * 3) * 1.1 / 10) * 10;  // +10% waste, rounded to 10 m
        const maxRun = byArea ? Math.max(...areas.map(a => a.c)) : avg;
        const camW = ip ? 6 : 4.5;
        const recW = ip ? 12 : 12, hddW = 7, routerW = mobile ? 10 : 0, monW = monitor ? 22 : 0;
        const loadW = Math.round(total * camW + recW + hddW + routerW + monW);
        const smpsA = total * 0.5 * 1.25;
        const smps = [5, 10, 20, 30].find(a => a >= smpsA) || 30;
        const poeW = Math.round(total * 6.5);
        const nightWord = colour ? 'full-colour night vision' : 'IR night vision';

        const items = [];
        if (byArea) {
            const groups = {};
            areas.forEach(a => { const key = (a.w === 'out' ? 'Outdoor bullet' : 'Indoor dome') + ', ' + lens(a.m) + ' lens'; (groups[key] = groups[key] || []).push(a.n); });
            Object.entries(groups).forEach(([k, ns]) => items.push([ns.length + ' × ' + k.split(',')[0].toLowerCase() + ' camera', mp + ' MP, ' + nightWord + ',' + k.split(',')[1] + (ip ? ', PoE' : '') + (audio && k.indexOf('Indoor') === 0 ? ', microphone' : '') + ' — for ' + ns.join(', ')]));
        } else {
        if (outdoor) items.push([outdoor + ' × outdoor bullet camera', mp + ' MP, ' + nightWord + ', weatherproof (IP66 or better)' + (ip ? ', PoE' : '')]);
        if (indoor) items.push([indoor + ' × indoor dome camera', mp + ' MP, ' + nightWord + (audio ? ', built-in microphone' : '') + (ip ? ', PoE' : '')]);
        if (audio && !indoor) items.push(['Audio', 'choose outdoor cameras with a built-in microphone']);
        }
        items.push([ch + '-channel ' + (ip ? 'NVR' : 'DVR'), (ip ? (ch <= 16 ? 'with ' + ch + ' built-in PoE ports, ' : 'with a PoE switch, ') : '') + 'H.265 recording, supports ' + mp + ' MP' + (audio ? ', audio input' : '') + (spare ? ' (' + spare + ' spare channel' + (spare > 1 ? 's' : '') + ' for later)' : '')]);
        items.push([disk ? disk + ' TB surveillance hard disk' : 'Hard disk: more than 20 TB', disk ? 'holds about ' + Math.floor(diskDays) + ' days at your settings (you asked for ' + days + ')' : 'needs a recorder with several disk bays — we will plan this on site']);
        if (ip) {
            items.push(['≈ ' + cableM + ' m Cat6 network cable', 'outdoor-grade for outside runs; ' + total * 2 + ' RJ45 connectors']);
            if (ch > 16) items.push(['PoE switch', total + '+ ports, about ' + poeW + ' W PoE budget']);
        } else {
            items.push(['≈ ' + cableM + ' m CCTV cable (3+1 coaxial)', total * 2 + ' BNC connectors and ' + total + ' DC power pins']);
            items.push([smps + ' A, 12 V CCTV power supply (SMPS)', 'one central supply for all ' + total + ' cameras']);
        }
        items.push(['Mounting', total + ' junction/back boxes' + (outdoor ? ' (outdoor ones sealed)' : '') + ', PVC casing or conduit along the cable route']);
        if (mobile) items.push(['Internet for mobile viewing', 'recorder connected to your Wi-Fi router by LAN cable; at least ' + Math.max(2, Math.ceil(total * 0.5)) + ' Mbps upload to watch several cameras at once']);
        if (monitor) items.push(['Monitor', '19–24 inch with HDMI, placed near the recorder or the owner']);
        let backupTxt = '';
        if (backupH > 0) {
            const wh = loadW * backupH / 0.85;
            const ah = Math.ceil(wh / 12 / 0.8);
            const va = [600, 800, 1100, 1500, 2000, 3000].find(v => v >= loadW / 0.6) || 3000;
            const batt = [7, 12, 26, 42, 65, 100, 150, 200].find(b => b >= ah);
            if (backupH <= 1 && loadW <= 120 && ah <= 12) backupTxt = va + ' VA UPS (built-in battery gives roughly ' + backupH + ' h at ' + loadW + ' W)';
            else backupTxt = (batt ? 'inverter or long-backup UPS of ' + va + ' VA or more with a ' + batt + ' Ah 12 V battery' : 'inverter with a battery bank of about ' + ah + ' Ah at 12 V');
            items.push(['Power backup for ' + backupH + ' h', backupTxt + ' — keeps the recorder' + (mobile ? ', router' : '') + ' and cameras running']);
        }

        out.innerHTML =
            '<div class="t-stats">' +
            '<div class="t-stat hl"><b>' + total + '</b><span>cameras (' + outdoor + ' outdoor, ' + indoor + ' indoor)</span></div>' +
            '<div class="t-stat"><b>' + ch + '-ch ' + (ip ? 'NVR' : 'DVR') + '</b><span>recorder</span></div>' +
            '<div class="t-stat"><b>' + (disk ? disk + ' TB' : '20+ TB') + '</b><span>hard disk for ' + days + ' days</span></div>' +
            '<div class="t-stat"><b>≈ ' + cableM + ' m</b><span>' + (ip ? 'Cat6' : 'coaxial') + ' cable</span></div>' +
            '</div>' +
            '<div class="t-table-wrap"><table class="t-table"><thead><tr><th>Item</th><th>Details</th></tr></thead><tbody>' +
            items.map(r => '<tr><td><strong>' + esc(r[0]) + '</strong></td><td>' + esc(r[1]) + '</td></tr>').join('') +
            '</tbody></table></div>' +
            '<ul class="t-list">' +
            '<li><i class="fa-solid fa-lightbulb" aria-hidden="true"></i><span>' + esc(PRESETS[place].tip) + '</span></li>' +
            '<li><i class="fa-solid fa-bolt" aria-hidden="true"></i><span>Total power load is about <strong>' + loadW + ' W</strong>.</span></li>' +
            (!ip && (maxRun > 70) ? '<li><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>Runs longer than about 70 m can weaken the picture on analog cable. An IP system handles long runs better.</span></li>' : '') +
            (ip && maxRun > 90 ? '<li><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>Network cable runs over 90–100 m need a PoE extender or a switch in between.</span></li>' : '') +
            (mp >= 5 && !ip ? '<li><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>5 MP and higher on analog needs a DVR that supports that resolution on every channel — check before buying.</span></li>' : '') +
            '</ul>' +
            '<p class="t-note">Disk estimate: ' + fmt(st.perDayGB, 1) + ' GB per day at H.265 (' + fmt(st.mbps, 1) + ' Mbps total). With H.265+ switched on in the recorder, you need about a third less.</p>';

        return { place, outdoor, indoor, total, ip, mp, days, duty, backupH, items, floors, byArea };
    }

    function summary(p) {
        const placeName = { home: 'Home', shop: 'Shop', office: 'Office', godown: 'Godown/Factory', school: 'School/Coaching', apartment: 'Apartment building' }[p.place];
        return 'Hi Sriparna Infotech, I planned CCTV on your website and want a quote.\n\n' +
            'Place: ' + placeName + ', ' + p.floors + ' floor(s)\n' +
            'System: ' + (p.ip ? 'IP (NVR)' : 'HD analog (DVR)') + ', ' + p.mp + ' MP, keep ' + p.days + ' days\n\n' +
            p.items.map(r => '• ' + r[0] + ' — ' + r[1]).join('\n') +
            (val(form, 'cuName') ? '\n\nName: ' + val(form, 'cuName') : '') +
            '\n' + (val(form, 'cuArea') ? 'Area: ' + val(form, 'cuArea') : 'My area: ') +
            (val(form, 'cuNote') ? '\nNote: ' + val(form, 'cuNote') : '');
    }

    let current = null;
    const run = () => { current = plan(); };
    persist(form, 'cctv-planner', () => ({ mode, areas }), x => { if (x && Array.isArray(x.areas)) { areas = x.areas; mode = x.mode || 'simple'; } });
    drawAreas();
    if (mode === 'areas') document.getElementById('tab-areas').click();
    form.addEventListener('input', e => {
        if (e.target.name === 'place' && e.target.value !== lastPlace) { lastPlace = e.target.value; applyPreset(lastPlace); }
        run();
    });
    $('#cctvWa').addEventListener('click', () => { if (current) openWa(summary(current), 'CCTV Planner WhatsApp'); });
    $('#cctvCopy').addEventListener('click', e => { if (current) copy(summary(current).replace(/\nMy area: $/, ''), e.currentTarget); });
    $('#cctvPrint').addEventListener('click', () => { event('tool_print', { tool: 'cctv-planner' }); window.print(); });
    lastPlace = val(form, 'place');
    run();
})();
