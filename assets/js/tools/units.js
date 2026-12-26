/* Tech unit converter: each panel is a small form built from a spec. */
(function () {
    'use strict';
    const { $, $$, num, fmt } = window.SIT;
    if (!$('.u-pan')) return;
    const f = (n, dp) => { if (!isFinite(n)) return '—'; const a = Math.abs(n); return fmt(n, dp !== undefined ? dp : a >= 100 ? 2 : a >= 1 ? 3 : 6); };
    const sel = (id, opts, v) => '<select class="f-select" id="' + id + '">' + opts.map(o => '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
    const inp = (id, v, lbl, unit) => '<div class="t-field"><label for="' + id + '">' + lbl + '</label><div class="t-inline"><input class="f-input" type="number" id="' + id + '" value="' + v + '" step="any" inputmode="decimal">' + (unit || '') + '</div></div>';
    const P = {
        st: {
            html: '<div class="t-grid">' + inp('stV', 1, 'Value', sel('stU', [['1', 'B'], ['1e3', 'KB'], ['1e6', 'MB'], ['1e9', 'GB'], ['1e12', 'TB']], '1e12')) +
                '<div class="t-field"><label for="stSys">Count as</label>' + sel('stSys', [['dec', 'Decimal (as sold: 1 TB = 1000 GB)'], ['bin', 'Binary (as Windows shows: 1 GB = 1024 MB)']], 'dec') + '</div></div><div class="t-result t-gap" id="stOut"></div>',
            run() {
                const base = $('#stSys').value === 'bin' ? 1024 : 1000, pw = { '1': 0, '1e3': 1, '1e6': 2, '1e9': 3, '1e12': 4 }[$('#stU').value];
                const bytes = num($('#stV').value) * Math.pow(base, pw);
                const names = ['B', 'KB', 'MB', 'GB', 'TB'];
                const row = b => names.map((n, i) => '<div class="t-stat"><b>' + f(bytes / Math.pow(b, i)) + '</b><span>' + n + (b === 1024 ? ' (binary)' : '') + '</span></div>').join('');
                $('#stOut').innerHTML = '<div class="t-stats">' + row(base) + '</div><p class="t-note">The same space shows as <strong>' + f(bytes / Math.pow(base === 1000 ? 1024 : 1000, 3), 1) + ' GB</strong> when counted ' + (base === 1000 ? 'the Windows way' : 'the way disks are sold') + '. That is why a 1 TB disk appears as about 931 GB.</p>';
            }
        },
        sp: {
            html: '<div class="t-grid">' + inp('spV', 100, 'Speed', sel('spU', [['1e3', 'Kbps'], ['1e6', 'Mbps'], ['1e9', 'Gbps'], ['8e3', 'KB/s'], ['8e6', 'MB/s']], '1e6')) + '</div><div class="t-result t-gap" id="spOut"></div>',
            run() {
                const bps = num($('#spV').value) * num($('#spU').value);
                $('#spOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + f(bps / 8e6) + '</b><span>MB/s (what downloads show)</span></div><div class="t-stat"><b>' + f(bps / 1e6) + '</b><span>Mbps (what plans say)</span></div><div class="t-stat"><b>' + f(bps / 8e3) + '</b><span>KB/s</span></div><div class="t-stat"><b>' + f(bps / 1e9) + '</b><span>Gbps</span></div></div><p class="t-note">1 byte = 8 bits. Real downloads are usually 5–10% slower than the line speed.</p>';
            }
        },
        dl: {
            html: '<div class="t-grid">' + inp('dlS', 4, 'File size', sel('dlSU', [['1e6', 'MB'], ['1e9', 'GB']], '1e9')) + inp('dlV', 50, 'Internet speed', '<span class="t-unit">Mbps</span>') + '</div><div class="t-result t-gap" id="dlOut"></div>',
            run() {
                const bits = num($('#dlS').value) * num($('#dlSU').value) * 8, sp = num($('#dlV').value) * 1e6 * 0.9;
                const s = sp > 0 ? bits / sp : Infinity;
                const t = !isFinite(s) ? '—' : s < 60 ? Math.round(s) + ' seconds' : s < 3600 ? Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s' : Math.floor(s / 3600) + ' h ' + Math.round(s % 3600 / 60) + ' min';
                $('#dlOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + t + '</b><span>about, at 90% of the plan speed</span></div></div>';
            }
        },
        pw: {
            html: '<div class="t-grid">' + inp('pwV', 300, 'Load', '<span class="t-unit">watts</span>') + inp('pwPf', 0.6, 'Power factor', '') + inp('pwVolt', 230, 'Voltage', '<span class="t-unit">V</span>') + '</div><div class="t-result t-gap" id="pwOut"></div>',
            run() {
                const w = num($('#pwV').value), pf = Math.max(0.1, num($('#pwPf').value, 0.6)), v = Math.max(1, num($('#pwVolt').value, 230));
                $('#pwOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + f(w / pf, 0) + ' VA</b><span>minimum UPS/inverter rating</span></div><div class="t-stat"><b>' + f(w / v, 2) + ' A</b><span>current at ' + v + ' V</span></div><div class="t-stat"><b>' + f(w / 1000, 3) + ' kW</b><span>kilowatts</span></div><div class="t-stat"><b>' + f(w * 24 / 1000, 2) + '</b><span>units (kWh) per day if on 24 h</span></div></div><p class="t-note">Choose a UPS about 25% above the VA shown so it is not running at its limit.</p>';
            }
        },
        px: {
            html: '<div class="t-grid">' + inp('pxW', 3.5, 'Width', sel('pxU', [['cm', 'cm'], ['mm', 'mm'], ['in', 'inch'], ['px', 'pixels']], 'cm')) + inp('pxH', 4.5, 'Height', '') + inp('pxD', 200, 'DPI', '') + '</div><div class="t-result t-gap" id="pxOut"></div>',
            run() {
                const u = $('#pxU').value, d = Math.max(1, num($('#pxD').value, 200)), k = { cm: d / 2.54, mm: d / 25.4, in: d, px: 1 }[u];
                const W = num($('#pxW').value) * k, H = num($('#pxH').value) * k;
                $('#pxOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + Math.round(W) + ' × ' + Math.round(H) + '</b><span>pixels at ' + d + ' DPI</span></div><div class="t-stat"><b>' + f(W / d * 2.54, 2) + ' × ' + f(H / d * 2.54, 2) + '</b><span>cm</span></div><div class="t-stat"><b>' + f(W / d, 2) + ' × ' + f(H / d, 2) + '</b><span>inches</span></div></div><p class="t-note">Forms that give only cm usually expect 200–300 DPI. Our Exam Photo Maker does this for you.</p>';
            }
        },
        ln: {
            html: '<div class="t-grid">' + inp('lnV', 100, 'Value', sel('lnU', [['0.001', 'mm'], ['0.01', 'cm'], ['1', 'metre'], ['1000', 'km'], ['0.0254', 'inch'], ['0.3048', 'feet'], ['0.9144', 'yard']], '0.3048')) + '</div><div class="t-result t-gap" id="lnOut"></div>',
            run() {
                const m = num($('#lnV').value) * num($('#lnU').value);
                const U = [['mm', 0.001], ['cm', 0.01], ['metres', 1], ['km', 1000], ['inches', 0.0254], ['feet', 0.3048], ['yards', 0.9144]];
                $('#lnOut').innerHTML = '<div class="t-stats">' + U.map(x => '<div class="t-stat"><b>' + f(m / x[1]) + '</b><span>' + x[0] + '</span></div>').join('') + '</div><p class="t-note">CCTV and network cable is sold by the metre; a 90 m coil is about 295 feet.</p>';
            }
        }
    };
    P.sc = {
        html: '<div class="t-grid">' + inp('scD', 24, 'Diagonal', '<span class="t-unit">inch</span>') + '<div class="t-field"><label for="scA">Shape</label>' + sel('scA', [['16:9', '16:9 (TV, monitor, laptop)'], ['16:10', '16:10'], ['21:9', '21:9 (ultrawide)'], ['4:3', '4:3 (old monitor)'], ['3:2', '3:2']], '16:9') + '</div>' + inp('scR', 1920, 'Horizontal pixels (optional)', '<span class="t-unit">px</span>') + '</div><div class="t-result t-gap" id="scOut"></div>',
        run() {
            const D = num($('#scD').value), [a, b] = $('#scA').value.split(':').map(Number), k = D / Math.hypot(a, b), w = a * k, h = b * k, px = num($('#scR').value);
            $('#scOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + f(w * 2.54, 1) + ' × ' + f(h * 2.54, 1) + ' cm</b><span>visible screen</span></div><div class="t-stat"><b>' + f(w, 1) + ' × ' + f(h, 1) + '"</b><span>inches</span></div><div class="t-stat"><b>' + f(D * 2.54, 1) + ' cm</b><span>diagonal</span></div>' + (px ? '<div class="t-stat"><b>' + f(px / w, 0) + ' PPI</b><span>sharpness</span></div>' : '') + '</div><p class="t-note">The outer frame adds 1–4 cm. Comfortable viewing distance for Full HD is about ' + f(D * 2.54 * 1.6 / 100, 1) + ' m.</p>';
        }
    };
    P.bt = {
        html: '<div class="t-grid">' + inp('btM', 10000, 'Capacity', '<span class="t-unit">mAh</span>') + inp('btV', 3.7, 'Cell voltage', '<span class="t-unit">V</span>') + inp('btP', 5000, 'Phone battery', '<span class="t-unit">mAh</span>') + inp('btW', 18, 'Charger', '<span class="t-unit">W</span>') + '</div><div class="t-result t-gap" id="btOut"></div>',
        run() {
            const wh = num($('#btM').value) * num($('#btV').value, 3.7) / 1000, phone = num($('#btP').value), chg = Math.max(1, num($('#btW').value, 18));
            const charges = phone ? wh * 0.65 / (phone * 3.85 / 1000) : 0;
            $('#btOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + f(wh, 1) + ' Wh</b><span>energy stored</span></div>' + (phone ? '<div class="t-stat"><b>' + f(charges, 1) + '×</b><span>full phone charges (power bank)</span></div>' : '') + '<div class="t-stat"><b>' + f(wh / chg / 0.8 * 60, 0) + ' min</b><span>to charge fully at ' + chg + ' W (about)</span></div></div><p class="t-note">Power banks lose about a third of their energy in conversion, which is why a 10,000 mAh bank charges a 5,000 mAh phone about 1.3 times, not twice. Airlines allow power banks up to 100 Wh in cabin baggage.</p>';
        }
    };
    P.el = {
        html: '<div class="t-grid">' + inp('elW', 150, 'Device power', '<span class="t-unit">W</span>') + inp('elH', 8, 'Hours per day', '') + inp('elR', 8, 'Rate per unit (kWh)', '<span class="t-unit">₹</span>') + '</div><div class="t-result t-gap" id="elOut"></div>',
        run() {
            const kwh = num($('#elW').value) * num($('#elH').value) / 1000, r = num($('#elR').value);
            $('#elOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>₹' + f(kwh * 30 * r, 0) + '</b><span>per month</span></div><div class="t-stat"><b>' + f(kwh, 2) + '</b><span>units per day</span></div><div class="t-stat"><b>' + f(kwh * 30, 1) + '</b><span>units per month</span></div><div class="t-stat"><b>₹' + f(kwh * 365 * r, 0) + '</b><span>per year</span></div></div><p class="t-note">Enter the per-unit rate from your electricity bill; slab rates differ. A desktop PC on 8 hours a day uses about as much as a ceiling fan running all day.</p>';
        }
    };
    $$('.u-pan').forEach(p => { const s = P[p.dataset.k]; p.innerHTML = s.html; p.addEventListener('input', () => s.run()); s.run(); });
})();
