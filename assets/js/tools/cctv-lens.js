/* CCTV lens and detail calculator.
   Scene width at distance D = D * sensorWidth / focalLength.
   Pixel density (px/m) = horizontal pixels / scene width.
   Detail levels follow IEC 62676-4 (DORI): detect 25, observe 62.5,
   recognise 125, identify 250 px/m. Number plates need about 250 px/m too. */
(function () {
    'use strict';
    const { $, num, fmt, persist, openWa } = window.SIT;
    const form = $('#clForm'); if (!form) return;
    const RES = { 2: 1920, 3: 2304, 4: 2560, 5: 2880, 6: 3072, 8: 3840 };
    const SENS = { '1/2.7': 5.37, '1/2.8': 5.12, '1/2.9': 4.96, '1/3': 4.8, '1/1.8': 7.18 };
    const DORI = [['Identify', 250, 'Face clear enough to tell who it is, for police', 'em'], ['Recognise', 125, 'Recognise someone you know', 'sky'], ['Observe', 62.5, 'See clothes and what they are doing', 'vio'], ['Detect', 25, 'See that a person is there', 'amb']];
    function run() {
        const mp = +form.elements.mp.value, px = RES[mp], sw = SENS[form.elements.sensor.value], f = num(form.elements.lens.value, 3.6), D = Math.max(0.5, num(form.elements.dist.value, 8));
        const hfov = 2 * Math.atan(sw / (2 * f)) * 180 / Math.PI, width = D * sw / f, ppm = px / width;
        const level = DORI.find(d => ppm >= d[1]);
        const maxD = DORI.map(d => [d, px * f / (sw * d[1])]);
        const need = DORI.map(d => [d, D * sw * d[1] / px]); // focal length needed at this distance
        const stat = (b, s, hl) => '<div class="t-stat' + (hl ? ' hl' : '') + '"><b>' + b + '</b><span>' + s + '</span></div>';
        $('#clOut').innerHTML = '<div class="t-stats">' + stat(Math.round(ppm) + ' px/m', 'detail at ' + D + ' m', true) + stat(fmt(width, 1) + ' m', 'width covered at ' + D + ' m') + stat(Math.round(hfov) + '°', 'viewing angle') + '</div>' +
            '<p class="t-verdict ' + (level && level[1] >= 125 ? 'good' : 'bad') + '">' + (level ? level[0] + ': ' + level[2] + '.' : 'Too little detail: a person will be only a few pixels wide.') + (ppm >= 250 ? ' Number plates are readable in daylight when the car is slow.' : '') + '</p>' +
            '<h3>How far each level reaches with this camera</h3><div class="t-table-wrap"><table class="t-table"><thead><tr><th>Level</th><th>Up to</th><th>Lens for ' + D + ' m</th></tr></thead><tbody>' +
            maxD.map(([d, m], i) => '<tr><td><b>' + d[0] + '</b><br><small>' + d[2] + '</small></td><td>' + fmt(m, 1) + ' m</td><td>' + (need[i][1] <= 12 ? fmt(need[i][1], 1) + ' mm' : 'over 12 mm or more MP') + '</td></tr>').join('') + '</tbody></table></div>';
        diagram(hfov, D, maxD);
    }
    function diagram(hfov, D, maxD) {
        const W = 360, H = 230, cx = W / 2, cy = H - 14, R = H - 30, far = Math.max(D * 1.2, maxD[3][1]), sc = R / far, a = Math.min(hfov, 170) / 2 * Math.PI / 180;
        const arc = (r, cls) => { const x1 = cx - r * Math.sin(a), y1 = cy - r * Math.cos(a), x2 = cx + r * Math.sin(a); return '<path class="' + cls + '" d="M' + cx + ' ' + cy + ' L' + x1 + ' ' + y1 + ' A' + r + ' ' + r + ' 0 0 1 ' + x2 + ' ' + y1 + ' Z"/>'; };
        const rings = maxD.slice().reverse().map(([d, m]) => arc(Math.min(R, m * sc), 'cl-' + d[3])).join('');
        const dl = cy - D * sc;
        $('#clDia').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Top view of what the camera covers">' + rings + '<line x1="20" x2="' + (W - 20) + '" y1="' + dl + '" y2="' + dl + '" class="cl-line"/><text x="' + (W - 22) + '" y="' + (dl - 5) + '" text-anchor="end" font-size="11" fill="#334155">' + D + ' m</text><circle cx="' + cx + '" cy="' + cy + '" r="6" fill="#0f172a"/></svg>' +
            '<p class="t-note">' + DORI.map(d => '<span class="cl-key cl-' + d[3] + '"></span> ' + d[0]).join(' &nbsp; ') + '</p>';
    }
    $('#clWa').addEventListener('click', () => openWa('Hi Sriparna Infotech, I need a CCTV camera to see faces clearly at about ' + form.elements.dist.value + ' metres. Please suggest a camera and lens.', 'CCTV Lens WhatsApp'));
    persist(form, 'cctvlens'); form.addEventListener('input', run); run();
})();
