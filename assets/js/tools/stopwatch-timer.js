/* Stopwatch and countdown timer. Times come from Date.now() differences,
   so they stay right even when the tab sleeps; the timer end is saved so a
   reload keeps counting. */
(function () {
    'use strict';
    const { $, download } = window.SIT;
    if (!$('#swTime')) return;
    const f = (ms, cs) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0') + (cs ? '.' + String(Math.floor(ms % 1000 / 10)).padStart(2, '0') : ''); };
    // stopwatch
    let sw0 = 0, swAcc = 0, swOn = false, laps = [], raf = null;
    const swNow = () => swAcc + (swOn ? Date.now() - sw0 : 0);
    const swDraw = () => { $('#swTime').textContent = f(swNow(), true); if (swOn) raf = requestAnimationFrame(swDraw); };
    $('#swGo').addEventListener('click', () => { if (swOn) { swAcc += Date.now() - sw0; swOn = false; $('#swGo').innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i> Start'; } else { sw0 = Date.now(); swOn = true; $('#swGo').innerHTML = '<i class="fa-solid fa-pause" aria-hidden="true"></i> Pause'; swDraw(); } });
    $('#swLap').addEventListener('click', () => { const t = swNow(); if (!t) return; const prev = laps.length ? laps[0].t : 0; laps.unshift({ t, d: t - prev }); const ds = laps.map(l => l.d), best = Math.min(...ds), worst = Math.max(...ds); $('#swLaps').innerHTML = '<table class="t-table"><thead><tr><th>Lap</th><th>Lap time</th><th>Total</th></tr></thead><tbody>' + laps.map((l, i) => '<tr class="' + (laps.length > 2 && l.d === best ? 'sw-best' : laps.length > 2 && l.d === worst ? 'sw-worst' : '') + '"><td>' + (laps.length - i) + '</td><td>' + f(l.d, true) + '</td><td>' + f(l.t, true) + '</td></tr>').join('') + '</tbody></table>'; $('#swCsv').hidden = false; });
    $('#swReset').addEventListener('click', () => { swOn = false; swAcc = 0; laps = []; $('#swLaps').innerHTML = ''; $('#swCsv').hidden = true; $('#swGo').innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i> Start'; $('#swTime').textContent = f(0, true); });
    $('#swCsv').addEventListener('click', () => download(new Blob(['Lap,Lap time,Total\n' + laps.slice().reverse().map((l, i) => (i + 1) + ',' + f(l.d, true) + ',' + f(l.t, true)).join('\n')], { type: 'text/csv' }), 'laps.csv'));
    // timer
    let end = 0, left = 0, iv = null, ac = null, alarm = null;
    const K = 'sit:timer', T0 = document.title;
    const tmDraw = () => { const ms = end ? Math.max(0, end - Date.now()) : left; $('#tmTime').textContent = f(ms + 999); document.title = end ? f(ms + 999) + ' · Timer' : T0; const tot = +$('#tmTime').dataset.total || 1; $('#tmBar').style.width = (100 - ms / tot * 100) + '%'; if (end && ms <= 0) ring(); };
    function beep() { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.4, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.45); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.5); }
    function ring() { clearInterval(iv); end = 0; left = 0; localStorage.removeItem(K); $('#tmGo').innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i> Start'; $('#tmMsg').textContent = 'Time is up!'; $('#tmMsg').hidden = false; beep(); let n = 0; alarm = setInterval(() => { beep(); if (++n > 14) clearInterval(alarm); }, 700); if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]); try { if (Notification.permission === 'granted') new Notification('Time is up!', { body: $('#tmLabel').value || 'Your timer has finished.' }); } catch (e) {} }
    const setMs = () => ((+$('#tmH').value || 0) * 3600 + (+$('#tmM').value || 0) * 60 + (+$('#tmS').value || 0)) * 1000;
    function start(ms) { clearInterval(alarm); $('#tmMsg').hidden = true; end = Date.now() + ms; localStorage.setItem(K, JSON.stringify({ end, total: +$('#tmTime').dataset.total })); iv = setInterval(tmDraw, 200); tmDraw(); $('#tmGo').innerHTML = '<i class="fa-solid fa-pause" aria-hidden="true"></i> Pause'; ac = ac || new (window.AudioContext || window.webkitAudioContext)(); try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) {} }
    $('#tmGo').addEventListener('click', () => { if (end) { left = end - Date.now(); end = 0; clearInterval(iv); localStorage.removeItem(K); $('#tmGo').innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i> Resume'; return; } const ms = left || setMs(); if (!left) $('#tmTime').dataset.total = ms; if (ms > 0) start(ms); });
    $('#tmReset').addEventListener('click', () => { clearInterval(iv); clearInterval(alarm); end = 0; left = 0; localStorage.removeItem(K); $('#tmMsg').hidden = true; $('#tmGo').innerHTML = '<i class="fa-solid fa-play" aria-hidden="true"></i> Start'; $('#tmTime').dataset.total = setMs(); tmDraw(); });
    document.querySelectorAll('[data-min]').forEach(b => b.addEventListener('click', () => { const m = +b.dataset.min; $('#tmH').value = Math.floor(m / 60); $('#tmM').value = m % 60; $('#tmS').value = 0; left = 0; clearInterval(iv); end = 0; $('#tmTime').dataset.total = m * 60000; start(m * 60000); }));
    ['tmH', 'tmM', 'tmS'].forEach(id => $('#' + id).addEventListener('input', () => { if (!end) { left = 0; $('#tmTime').dataset.total = setMs(); tmDraw(); } }));
    try { const s = JSON.parse(localStorage.getItem(K) || 'null'); if (s && s.end > Date.now()) { $('#tmTime').dataset.total = s.total; start(s.end - Date.now()); } } catch (e) {}
    $('#tmTime').dataset.total = $('#tmTime').dataset.total || setMs(); tmDraw();
    $('#swFull').addEventListener('click', () => { const el = $('#tmCard'); (el.requestFullscreen ? el.requestFullscreen() : Promise.reject()).catch(() => {}); });
})();
