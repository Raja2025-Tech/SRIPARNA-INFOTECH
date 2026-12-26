(function () {
    'use strict';
    const { $, num, fmt, persist, val } = window.SIT;
    const M = window.SICCTV;
    const form = $('#stForm'), out = $('#stOut');
    if (!form) return;
    let mode = 'need', rows = [{ n: 4, mp: 2, fps: 15, kb: '' }];
    const MPS = [[1, '1 MP (720p)'], [2, '2 MP (1080p)'], [3, '3 MP'], [4, '4 MP'], [5, '5 MP'], [6, '6 MP'], [8, '8 MP (4K)'], [12, '12 MP']];
    const tb = $('#camTable tbody');
    const draw = () => {
        tb.innerHTML = rows.map((r, i) => '<tr data-i="' + i + '"><td data-l="Cameras"><input class="f-input" type="number" data-k="n" value="' + r.n + '" min="0" max="128" inputmode="numeric" aria-label="Number of cameras"></td>' +
            '<td data-l="Resolution"><select class="f-select" data-k="mp" aria-label="Resolution">' + MPS.map(m => '<option value="' + m[0] + '"' + (+r.mp === m[0] ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select></td>' +
            '<td data-l="FPS"><select class="f-select" data-k="fps" aria-label="Frames per second">' + [8, 10, 12, 15, 20, 25, 30].map(f => '<option' + (+r.fps === f ? ' selected' : '') + '>' + f + '</option>').join('') + '</select></td>' +
            '<td data-l="Bitrate kbps"><input class="f-input" type="number" data-k="kb" value="' + r.kb + '" min="64" max="32768" inputmode="numeric" placeholder="auto" aria-label="Bitrate in kbps"></td>' +
            '<td><button type="button" class="t-btn small" data-rm aria-label="Remove row"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></td></tr>').join('');
    };
    tb.addEventListener('input', e => { const tr = e.target.closest('tr'), k = e.target.dataset.k; if (!tr || !k) return; rows[+tr.dataset.i][k] = k === 'kb' ? e.target.value : num(e.target.value); e.stopPropagation(); run(); form._sit.save(); });
    tb.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b || rows.length < 2) return; rows.splice(+b.closest('tr').dataset.i, 1); draw(); run(); form._sit.save(); });
    $('#camAdd').addEventListener('click', () => { rows.push({ n: 2, mp: 4, fps: 15, kb: '' }); draw(); run(); form._sit.save(); });
    function mbpsOf(codec) {
        return rows.reduce((s, r) => {
            const per = num(r.kb) > 0 ? num(r.kb) / 1024 : M.bitrate(+r.mp, codec) * Math.pow(Math.max(1, +r.fps) / 17, 0.8);
            return s + per * Math.max(0, num(r.n));
        }, 0);
    }
    function run() {
        const codec = val(form, 'codec'), duty = Math.min(1, num(val(form, 'duty'), 1)), bays = num(val(form, 'bays'), 1);
        const cams = rows.reduce((s, r) => s + Math.max(0, num(r.n)), 0);
        const mbps = mbpsOf(codec), perDayGB = M.gbPerDay(mbps) * duty;
        if (!cams) { out.innerHTML = '<p class="t-note">Add at least one camera.</p>'; return; }
        const ch = M.channels(cams);
        const stats = (a) => '<div class="t-stats">' + a.map((x, i) => '<div class="t-stat' + (i ? '' : ' hl') + '"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>').join('') + '</div>';
        if (mode === 'need') {
            const days = Math.max(1, num(val(form, 'days'), 30));
            const needTB = perDayGB * days / 1024 / M.USABLE;
            const perBay = needTB / bays;
            const disk = M.DISKS.find(d => d >= perBay);
            const lbl = d => d < 1 ? '500 GB' : d + ' TB';
            out.innerHTML = stats([[disk ? (bays > 1 ? bays + ' × ' : '') + lbl(disk) : 'Over ' + bays * 20 + ' TB', 'disk' + (bays > 1 ? 's' : '') + ' to buy'], [fmt(needTB, 2) + ' TB', 'space used for ' + days + ' days'], [fmt(perDayGB, 1) + ' GB', 'recorded per day'], [fmt(mbps, 1) + ' Mbps', 'total bitrate · ' + cams + ' cams']]) +
                (disk ? '<p class="t-ok">' + (bays > 1 ? bays + ' × ' : '') + lbl(disk) + ' keeps about <strong>' + Math.floor(M.daysOn(disk * bays, perDayGB)) + ' days</strong> before the oldest footage is overwritten.</p>' : '<p class="t-warn">This needs a recorder with more disk bays. We can plan it for you.</p>') +
                '<div class="t-table-wrap"><table class="t-table"><thead><tr><th>Disk</th><th class="num">Days kept</th></tr></thead><tbody>' +
                [1, 2, 3, 4, 6, 8, 10, 12].map(d => '<tr' + (d === disk ? ' class="best"' : '') + '><td>' + (bays > 1 ? bays + ' × ' : '') + d + ' TB</td><td class="num">' + Math.floor(M.daysOn(d * bays, perDayGB)) + '</td></tr>').join('') + '</tbody></table></div>' +
                '<p class="t-note">Recorder needed: at least ' + ch + ' channels, and ' + fmt(mbps * 1.2, 0) + ' Mbps or more incoming bandwidth (NVR).</p>' +
                (codec.indexOf('plus') < 0 ? '<p class="t-note">Switching to the smart (+) codec, if your recorder has it, needs about a third less disk.</p>' : '');
        } else {
            const disk = num(val(form, 'disk'), 1) * bays;
            const d = M.daysOn(disk, perDayGB);
            out.innerHTML = stats([[Math.floor(d) + ' days', 'of recording'], [fmt(d * 24, 0) + ' h', 'total hours kept'], [fmt(perDayGB, 1) + ' GB', 'recorded per day'], [fmt(mbps, 1) + ' Mbps', 'total bitrate']]) +
                (d < 7 ? '<p class="t-warn">Less than a week is risky — many thefts are noticed days later. Consider a bigger disk, motion recording or the smart codec.</p>' : '<p class="t-ok">Good — that covers ' + (d >= 30 ? 'a full month' : 'more than a week') + '.</p>');
        }
    }
    persist(form, 'cctv-storage2', () => rows, x => { if (Array.isArray(x) && x.length) rows = x; });
    form.addEventListener('input', run);
    form.querySelector('[role="tablist"]').addEventListener('tabchange', e => { mode = e.detail.id === 'tab-days' ? 'days' : 'need'; run(); });
    draw(); run();
})();
