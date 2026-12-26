/* Net check: browser speed test against Cloudflare's public speed test
   endpoints (speed.cloudflare.com/__down and /__up), IP via ipify, then a
   plain-language "what is this enough for" readout. */
(function () {
    'use strict';
    const { $, esc, fmt, event, copy, openWa } = window.SIT;
    const HK = 'sit:net-history';
    const hist = () => { try { return JSON.parse(localStorage.getItem(HK) || '[]'); } catch (e) { return []; } };
    if (!$('#ncGo')) return;
    const CF = 'https://speed.cloudflare.com';
    let res = null;
    const now = () => performance.now();
    const bar = p => { $('#ncBar').style.width = Math.min(100, p) + '%'; };
    async function ping(n) {
        const t = [];
        for (let i = 0; i < n; i++) { const s = now(); await fetch(CF + '/__down?bytes=0&r=' + Math.random(), { cache: 'no-store' }); t.push(now() - s); }
        t.sort((a, b) => a - b); const med = t[Math.floor(t.length / 2)];
        let j = 0; for (let i = 1; i < t.length; i++) j += Math.abs(t[i] - t[i - 1]);
        return { ping: med, jitter: j / (t.length - 1) };
    }
    async function down() {
        let best = 0, total = 0;
        for (const bytes of [1e5, 1e6, 5e6, 1e7, 2.5e7]) {
            const s = now(); const r = await fetch(CF + '/__down?bytes=' + bytes + '&r=' + Math.random(), { cache: 'no-store' });
            await r.arrayBuffer(); const sec = (now() - s) / 1000;
            const mbps = bytes * 8 / sec / 1e6; best = Math.max(best, mbps); total += sec;
            $('#ncDown').textContent = fmt(best, 1); bar(20 + total * 6);
            if (sec > 4 || total > 10) break;
        }
        /* One connection cannot fill a fast fibre line; measure fast lines with 4 at once, like big speed tests do. */
        if (best > 30) {
            const n = 4, bytes = best > 150 ? 2.5e7 : 1e7, s = now(); let got = 0;
            await Promise.all(Array.from({ length: n }, async () => { const r = await fetch(CF + '/__down?bytes=' + bytes + '&r=' + Math.random(), { cache: 'no-store' }); got += (await r.arrayBuffer()).byteLength; }));
            best = Math.max(best, got * 8 / ((now() - s) / 1000) / 1e6); $('#ncDown').textContent = fmt(best, 1); bar(65);
        }
        return best;
    }
    async function up() {
        let best = 0, total = 0;
        for (const bytes of [1e5, 1e6, 3e6, 8e6]) {
            const body = new Uint8Array(bytes); const s = now();
            await fetch(CF + '/__up', { method: 'POST', body, cache: 'no-store' });
            const sec = (now() - s) / 1000; const mbps = bytes * 8 / sec / 1e6; best = Math.max(best, mbps); total += sec;
            $('#ncUp').textContent = fmt(best, 1); bar(70 + total * 5);
            if (sec > 4 || total > 8) break;
        }
        if (best > 30) {
            const n = 3, bytes = 8e6, s = now();
            await Promise.all(Array.from({ length: n }, () => fetch(CF + '/__up', { method: 'POST', body: new Uint8Array(bytes), cache: 'no-store' })));
            best = Math.max(best, n * bytes * 8 / ((now() - s) / 1000) / 1e6); $('#ncUp').textContent = fmt(best, 1);
        }
        return best;
    }
    async function ip() {
        try { const j = await (await fetch('https://api.ipify.org?format=json', { cache: 'no-store' })).json(); $('#ncIp').textContent = j.ip; } catch (e) { $('#ncIp').textContent = 'Could not check'; }
        try { const m = await (await fetch(CF + '/meta', { cache: 'no-store' })).json(); if (m.asOrganization) $('#ncIsp').textContent = m.asOrganization + (m.city ? ' · ' + m.city : ''); if (m.clientIp && $('#ncIp').textContent === 'Could not check') $('#ncIp').textContent = m.clientIp; } catch (e) { $('#ncIsp').textContent = 'Not available'; }
        const c = navigator.connection; $('#ncType').textContent = c && c.effectiveType ? (c.type ? c.type + ', ' : '') + c.effectiveType.toUpperCase() + ' signal' : 'Not reported by this browser';
    }
    function verdicts() {
        if (!res) return;
        const d = res.down, u = res.up, p = res.ping, cams = Math.max(1, +$('#ncCams').value || 1);
        const row = (ok, txt) => '<li><i class="' + (ok ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark') + '" aria-hidden="true"></i><span>' + txt + '</span></li>';
        const camSd = Math.floor(u / 0.5), camHd = Math.floor(u / 2);
        const list = [
            [d >= 3 && u >= 1.5 && p < 150, 'Online classes and Zoom / Google Meet calls'],
            [d >= 5 && u >= 3 && p < 100, 'HD video calls with good quality'],
            [d >= 5, 'YouTube and OTT in Full HD (1080p)'],
            [d >= 25, '4K streaming on a smart TV'],
            [p < 60 && d >= 10, 'Online gaming without lag'],
            [d >= 50, 'A family of 4–5 all online at once'],
            [u >= 0.5 * cams, 'Watching ' + cams + ' CCTV camera' + (cams > 1 ? 's' : '') + ' on mobile in standard quality'],
            [u >= 2 * cams, 'Watching ' + cams + ' CCTV camera' + (cams > 1 ? 's' : '') + ' on mobile in HD']
        ];
        const tips = [];
        if (u < 2) tips.push('Upload is low. If this is the CCTV site, set the app to "SD / Fluent" quality, or ask your provider about a plan with better upload.');
        if (p > 100) tips.push('High delay. Restart the router, move closer to it, or use a LAN cable.');
        if (d < 10) tips.push('Test again next to the router. If it is fast there, the Wi-Fi coverage is the problem, not the plan.');
        const plan = +$('#ncPlan').value;
        if (plan) tips.push(d >= plan * 0.8 ? 'You are getting ' + Math.round(d / plan * 100) + '% of your ' + plan + ' Mbps plan — that is good.' : 'You are getting only ' + Math.round(d / plan * 100) + '% of your ' + plan + ' Mbps plan. Test next to the router or on a LAN cable; if it is still low, complain to your provider with these results.');
        $('#ncOut').innerHTML = '<ul class="t-list">' + list.map(x => row(x[0], x[1])).join('') + '</ul>' +
            '<p class="t-note">Your upload can stream about <strong>' + camSd + '</strong> CCTV camera' + (camSd === 1 ? '' : 's') + ' in standard quality or <strong>' + camHd + '</strong> in HD at the same time.</p>' +
            (tips.length ? '<div class="t-warn">' + tips.map(esc).join('<br>') + '</div>' : '');
    }
    function drawHist() {
        const h = hist();
        $('#ncClear').hidden = $('#ncWa').hidden = !h.length;
        if (!h.length) return;
        const best = Math.max(...h.map(x => x.d));
        $('#ncHist').innerHTML = '<div class="t-table-wrap"><table class="t-table"><thead><tr><th>When / where</th><th class="num">Down</th><th class="num">Up</th><th class="num">Delay</th></tr></thead><tbody>' +
            h.slice(0, 12).map(x => '<tr' + (x.d === best ? ' class="best"' : '') + '><td>' + esc(new Date(x.t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })) + (x.w ? '<br><small>' + esc(x.w) + '</small>' : '') + '</td><td class="num">' + fmt(x.d, 1) + '</td><td class="num">' + fmt(x.u, 1) + '</td><td class="num">' + Math.round(x.p) + '</td></tr>').join('') + '</tbody></table></div>' +
            (h.length > 1 && Math.min(...h.slice(0, 6).map(x => x.d)) < best * 0.4 ? '<p class="t-warn">Some places get less than half the speed of your best spot. That points to weak Wi-Fi coverage there, not a slow plan.</p>' : '');
    }
    const summary = () => res ? 'Speed test' + ($('#ncWhere').value ? ' (' + $('#ncWhere').value + ')' : '') + ': ' + fmt(res.down, 1) + ' Mbps down, ' + fmt(res.up, 1) + ' Mbps up, ' + Math.round(res.ping) + ' ms delay' + ($('#ncIsp').textContent && $('#ncIsp').textContent !== '—' ? ', ' + $('#ncIsp').textContent : '') : '';
    $('#ncCopy').addEventListener('click', e => copy(summary(), e.currentTarget));
    $('#ncClear').addEventListener('click', () => { localStorage.removeItem(HK); $('#ncHist').innerHTML = '<p class="t-note">History cleared.</p>'; drawHist(); });
    $('#ncWa').addEventListener('click', () => {
        const h = hist().slice(0, 8);
        openWa('Hi Sriparna Infotech, my internet / Wi-Fi is slow. My speed tests:\n' + h.map(x => '• ' + (x.w || 'test') + ': ' + fmt(x.d, 1) + ' down / ' + fmt(x.u, 1) + ' up Mbps, ' + Math.round(x.p) + ' ms').join('\n') + ($('#ncPlan').value ? '\nMy plan: ' + $('#ncPlan').value + ' Mbps' : '') + '\n\nMy area: ', 'Net Check WhatsApp');
    });
    $('#ncPlan').addEventListener('input', verdicts);
    drawHist();
    $('#ncCams').addEventListener('input', verdicts);
    $('#ncGo').addEventListener('click', async () => {
        const b = $('#ncGo'); b.disabled = true; bar(2);
        ['ncDown', 'ncUp', 'ncPing', 'ncJit'].forEach(id => { $('#' + id).textContent = '…'; });
        try {
            ip();
            $('#ncMsg').textContent = 'Measuring delay…'; const pj = await ping(8);
            $('#ncPing').textContent = Math.round(pj.ping); $('#ncJit').textContent = Math.round(pj.jitter); bar(15);
            $('#ncMsg').textContent = 'Testing download…'; const d = await down();
            $('#ncMsg').textContent = 'Testing upload…'; const u = await up();
            res = { down: d, up: u, ping: pj.ping }; bar(100);
            $('#ncMsg').textContent = 'Done. Test again from another room to compare Wi-Fi coverage.';
            verdicts(); event('tool_speedtest', { down: Math.round(d), up: Math.round(u) });
            const h = hist(); h.unshift({ t: Date.now(), w: $('#ncWhere').value.trim().slice(0, 40), d, u, p: pj.ping }); try { localStorage.setItem(HK, JSON.stringify(h.slice(0, 30))); } catch (e) {}
            drawHist(); $('#ncCopy').disabled = false;
        } catch (e) {
            $('#ncMsg').innerHTML = 'The test server could not be reached from this network. Check that you are online, turn off any ad blocker for this page, or try again in a minute.';
            bar(0);
        }
        b.disabled = false;
    });
})();
