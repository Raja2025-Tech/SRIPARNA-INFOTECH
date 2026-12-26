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

    let lastPlace = val(form, 'place');
    function applyPreset(place) {
        const p = PRESETS[place]; if (!p) return;
        ['outdoor', 'indoor', 'floors', 'cableAvg'].forEach(k => { form.elements[k].value = p[k]; });
    }

    function plan() {
        const place = val(form, 'place');
        const outdoor = Math.max(0, Math.round(num(val(form, 'outdoor'))));
        const indoor = Math.max(0, Math.round(num(val(form, 'indoor'))));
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
        const cableM = Math.ceil(total * (avg + (floors - 1) * 3) * 1.1 / 10) * 10;  // +10% waste, rounded to 10 m
        const camW = ip ? 6 : 4.5;
        const recW = ip ? 12 : 12, hddW = 7, routerW = mobile ? 10 : 0, monW = monitor ? 22 : 0;
        const loadW = Math.round(total * camW + recW + hddW + routerW + monW);
        const smpsA = total * 0.5 * 1.25;
        const smps = [5, 10, 20, 30].find(a => a >= smpsA) || 30;
        const poeW = Math.round(total * 6.5);
        const nightWord = colour ? 'full-colour night vision' : 'IR night vision';

        const items = [];
        if (outdoor) items.push([outdoor + ' × outdoor bullet camera', mp + ' MP, ' + nightWord + ', weatherproof (IP66 or better)' + (ip ? ', PoE' : '')]);
        if (indoor) items.push([indoor + ' × indoor dome camera', mp + ' MP, ' + nightWord + (audio ? ', built-in microphone' : '') + (ip ? ', PoE' : '')]);
        if (audio && !indoor) items.push(['Audio', 'choose outdoor cameras with a built-in microphone']);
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
            (!ip && (avg > 70) ? '<li><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>Runs longer than about 70 m can weaken the picture on analog cable. An IP system handles long runs better.</span></li>' : '') +
            (ip && avg > 90 ? '<li><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>Network cable runs over 90–100 m need a PoE extender or a switch in between.</span></li>' : '') +
            (mp >= 5 && !ip ? '<li><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>5 MP and higher on analog needs a DVR that supports that resolution on every channel — check before buying.</span></li>' : '') +
            '</ul>' +
            '<p class="t-note">Disk estimate: ' + fmt(st.perDayGB, 1) + ' GB per day at H.265 (' + fmt(st.mbps, 1) + ' Mbps total). With H.265+ switched on in the recorder, you need about a third less.</p>';

        return { place, outdoor, indoor, total, ip, mp, days, duty, backupH, items, floors };
    }

    function summary(p) {
        const placeName = { home: 'Home', shop: 'Shop', office: 'Office', godown: 'Godown/Factory', school: 'School/Coaching', apartment: 'Apartment building' }[p.place];
        return 'Hi Sriparna Infotech, I planned CCTV on your website and want a quote.\n\n' +
            'Place: ' + placeName + ', ' + p.floors + ' floor(s)\n' +
            'System: ' + (p.ip ? 'IP (NVR)' : 'HD analog (DVR)') + ', ' + p.mp + ' MP, keep ' + p.days + ' days\n\n' +
            p.items.map(r => '• ' + r[0] + ' — ' + r[1]).join('\n') +
            '\n\nMy area: ';
    }

    let current = null;
    const run = () => { current = plan(); };
    persist(form, 'cctv-planner');
    form.addEventListener('input', e => {
        if (e.target.name === 'place' && e.target.value !== lastPlace) { lastPlace = e.target.value; applyPreset(lastPlace); }
        run();
    });
    $('#cctvWa').addEventListener('click', () => { if (current) openWa(summary(current), 'CCTV Planner WhatsApp'); });
    $('#cctvCopy').addEventListener('click', e => { if (current) copy(summary(current).replace(/\n\nMy area: $/, ''), e.currentTarget); });
    $('#cctvPrint').addEventListener('click', () => { event('tool_print', { tool: 'cctv-planner' }); window.print(); });
    lastPlace = val(form, 'place');
    run();
})();
