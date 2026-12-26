(function () {
    'use strict';
    const { $, num, fmt, persist } = window.SIT;
    const form = $('#duForm'); if (!form) return;
    // [key, label, GB per hour, Mbps while in use]
    const A = [['yt', 'YouTube / streaming', null, null], ['reels', 'Reels, Shorts, Facebook', 0.8, 3], ['call', 'Video calls', 1.0, 3], ['class', 'Online classes / meetings', 0.7, 2], ['music', 'Music', 0.08, 0.3], ['web', 'Browsing, WhatsApp, email', 0.12, 1], ['game', 'Online gaming', 0.08, 1], ['cctv', 'CCTV viewing on phone (per camera)', 0.4, 1.5]];
    const YT = { '480': [0.6, 1.5], '720': [1.3, 3], '1080': [2.7, 6], '2160': [7, 25] };
    function run() {
        let day = 0, peak = 0; const rows = [];
        A.forEach(([k, label, gb, mbps]) => {
            const h = num(form.elements['h_' + k].value); if (!h) return;
            if (k === 'yt') { [gb, mbps] = YT[form.elements.q.value]; }
            const d = h * gb * (k === 'cctv' ? Math.max(1, num(form.elements.cams.value, 1)) : 1); day += d; rows.push([label, d]);
            peak += mbps;
        });
        const extra = num(form.elements.dl.value) / 30; day += extra; if (extra) rows.push(['Downloads and updates', extra]);
        const people = Math.max(1, num(form.elements.ppl.value, 1)), month = day * 30, simult = Math.ceil(Math.max(peak * 0.6, people * 8) + 2);
        const per = day / people, mob = [1, 1.5, 2, 2.5, 3].find(p => p >= per * 1.1) || null;
        const speed = [30, 40, 50, 100, 150, 200, 300].find(s => s >= simult * 1.3) || 300;
        const stat = (b, s, hl) => '<div class="t-stat' + (hl ? ' hl' : '') + '"><b>' + b + '</b><span>' + s + '</span></div>';
        $('#duOut').innerHTML = '<div class="t-stats">' + stat(fmt(month, 0) + ' GB', 'per month for the house', true) + stat(fmt(day, 1) + ' GB', 'per day') + stat(fmt(per, 1) + ' GB', 'per person per day') + stat(speed + ' Mbps', 'home broadband speed to choose') + '</div>' +
            '<p class="t-verdict good">' + (mob ? 'On mobile data, a ' + mob + ' GB/day plan per person is enough.' : 'More than 3 GB a day per person — a home Wi-Fi connection will be cheaper than mobile data.') + '</p>' +
            '<div class="t-table-wrap"><table class="t-table"><thead><tr><th>What</th><th>GB per month</th></tr></thead><tbody>' + rows.map(r => '<tr><td>' + r[0] + '</td><td>' + fmt(r[1] * 30, 1) + '</td></tr>').join('') + '</tbody></table></div>' +
            '<p class="t-note">Estimates. Apps use less data on "data saver" settings. For CCTV recording to the cloud, upload speed matters more than download speed.</p>';
    }
    persist(form, 'datause'); form.addEventListener('input', run); run();
})();
