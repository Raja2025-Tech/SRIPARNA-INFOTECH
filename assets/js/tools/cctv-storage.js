(function () {
    'use strict';
    const { $, num, fmt, persist, val } = window.SIT;
    const M = window.SICCTV;
    const form = $('#stForm'), out = $('#stOut');
    if (!form) return;
    let mode = 'need';
    function run() {
        const cams = Math.max(1, Math.round(num(val(form, 'cams'), 1)));
        const mp = num(val(form, 'mp'), 2), codec = val(form, 'codec'), duty = Math.min(1, num(val(form, 'duty'), 1));
        const per = M.storage([{ mp, count: cams }], codec, 1, duty);
        if (mode === 'need') {
            const days = Math.max(1, num(val(form, 'days'), 30));
            const s = M.storage([{ mp, count: cams }], codec, days, duty);
            out.innerHTML = '<div class="t-stats">' +
                '<div class="t-stat hl"><b>' + (s.disk ? (s.disk < 1 ? '500 GB' : s.disk + ' TB') : 'Over 20 TB') + '</b><span>disk to buy</span></div>' +
                '<div class="t-stat"><b>' + fmt(s.needTB, 2) + ' TB</b><span>space actually used</span></div>' +
                '<div class="t-stat"><b>' + fmt(per.perDayGB, 1) + ' GB</b><span>recorded per day</span></div>' +
                '<div class="t-stat"><b>' + fmt(s.mbps, 1) + ' Mbps</b><span>total bitrate</span></div></div>' +
                (s.disk ? '<p class="t-ok">A ' + (s.disk < 1 ? '500 GB' : s.disk + ' TB') + ' disk keeps about <strong>' + Math.floor(M.daysOn(s.disk, per.perDayGB)) + ' days</strong> before the oldest footage is overwritten.</p>' : '<p class="t-warn">This needs a recorder with more than one disk bay. We can plan it for you.</p>') +
                (codec.indexOf('plus') < 0 ? '<p class="t-note">Tip: switching to the smart (+) codec, if your recorder has it, needs about a third less disk.</p>' : '');
        } else {
            const disk = num(val(form, 'disk'), 1);
            const d = M.daysOn(disk, per.perDayGB);
            out.innerHTML = '<div class="t-stats">' +
                '<div class="t-stat hl"><b>' + Math.floor(d) + ' days</b><span>of recording</span></div>' +
                '<div class="t-stat"><b>' + fmt(d * 24, 0) + ' h</b><span>total hours kept</span></div>' +
                '<div class="t-stat"><b>' + fmt(per.perDayGB, 1) + ' GB</b><span>recorded per day</span></div></div>' +
                (d < 7 ? '<p class="t-warn">Less than a week is risky — many thefts are noticed days later. Consider a bigger disk or motion recording.</p>' : '');
        }
    }
    persist(form, 'cctv-storage');
    form.addEventListener('input', run);
    form.querySelector('[role="tablist"]').addEventListener('tabchange', e => { mode = e.detail.id === 'tab-days' ? 'days' : 'need'; run(); });
    run();
})();
