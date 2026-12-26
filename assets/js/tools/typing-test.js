(function () {
    'use strict';
    const { $, esc } = window.SIT;
    const box = $('#ttText'); if (!box) return;
    const P = {
        office: ['The office will remain closed on Monday on account of the state holiday. All employees are requested to complete their pending files by Saturday and submit the weekly report to the section officer before leaving.', 'Applications received after the last date will not be considered under any circumstances. Candidates are advised to keep a printed copy of the online form and the fee receipt for future reference.', 'The committee met on the fifth of this month and reviewed the progress of the new building. It was decided that the work on the second floor should be finished before the monsoon arrives.', 'Please find enclosed the bill for the repair of the computer and the printer in the accounts section. Kindly arrange for the payment at the earliest so that the annual maintenance contract can be renewed.'],
        general: ['India is a land of many languages, festivals and traditions. People from different regions live together and share their culture, food and music, which makes the country colourful and unique.', 'Regular exercise keeps the body fit and the mind fresh. A short walk in the morning, enough sleep and simple home food can do more for good health than any medicine.', 'Computers have changed the way we work, study and communicate. Today even small shops keep their accounts, bills and stock records on a computer or a mobile phone.', 'Trees give us oxygen, shade, fruit and wood. Planting a tree and taking care of it for a few years is one of the simplest ways to help our environment.'],
        numbers: ['Invoice No. 4521 dated 12/08/2026 for Rs. 18,450.00 includes GST at 18% on 3 printers, 12 cartridges and 2 UPS units delivered to Room 205, Block C.', 'Roll No. 23017, Registration No. WB-2026-11843, Centre Code 0457. Reporting time 9:30 AM; the exam starts at 10:15 AM and ends at 12:15 PM.']
    };
    let target = '', start = 0, timer = null, dur = 60, running = false, done = false;
    function make() {
        const c = $('#ttKind').value;
        if (c === 'custom') target = $('#ttCustom').value.trim().replace(/\s+/g, ' ') || P.general[0];
        else { const arr = P[c].slice().sort(() => Math.random() - 0.5); target = ''; let i = 0; while (target.length < dur * 14) target += (target ? ' ' : '') + arr[i++ % arr.length]; }
        reset();
    }
    function reset() { clearInterval(timer); running = false; done = false; $('#ttIn').value = ''; $('#ttIn').disabled = false; $('#ttTime').textContent = fmtT(dur); paint(); $('#ttRes').innerHTML = '<p class="t-note">Start typing in the box to begin the timer.</p>'; }
    const fmtT = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    function paint() {
        const v = $('#ttIn').value; let h = '';
        for (let i = 0; i < Math.min(target.length, v.length + 300); i++) { const c = esc(target[i]); h += i < v.length ? (v[i] === target[i] ? '<span class="ok">' + c + '</span>' : '<span class="bad">' + c + '</span>') : i === v.length ? '<span class="cur">' + c + '</span>' : c; }
        box.innerHTML = h; const cur = box.querySelector('.cur'); if (cur) box.scrollTop = Math.max(0, cur.offsetTop - box.offsetTop - 40);
    }
    function stats(final) {
        const v = $('#ttIn').value, el = Math.max(1, (Date.now() - start) / 1000), min = el / 60;
        // word-level comparison, like most government typing tests
        const tw = target.split(' '), vw = v.trim().split(/\s+/).filter(Boolean); let wrong = 0; const mistakes = [];
        vw.forEach((w, i) => { if (w !== tw[i]) { wrong++; if (mistakes.length < 20) mistakes.push([tw[i] || '', w]); } });
        let ce = 0; for (let i = 0; i < v.length; i++) if (v[i] !== target[i]) ce++;
        const gross = v.length / 5 / min, net = Math.max(0, gross - wrong / min), acc = v.length ? (v.length - ce) / v.length * 100 : 100;
        const s = (b, t, hl) => '<div class="t-stat' + (hl ? ' hl' : '') + '"><b>' + b + '</b><span>' + t + '</span></div>';
        $('#ttRes').innerHTML = '<div class="t-stats">' + s(Math.round(net), 'net words per minute', true) + s(Math.round(gross), 'gross WPM') + s(acc.toFixed(1) + '%', 'accuracy') + s(wrong, 'wrong words') + s(Math.round(v.length / min), 'keystrokes per minute') + '</div>' +
            (final ? '<p class="t-verdict ' + (net >= +$('#ttGoal').value ? 'good">You reached the target of ' + $('#ttGoal').value + ' WPM.' : 'bad">Target ' + $('#ttGoal').value + ' WPM not reached yet. Keep practising.') + '</p>' +
            (mistakes.length ? '<h3>Mistakes</h3><div class="t-table-wrap"><table class="t-table"><thead><tr><th>Should be</th><th>You typed</th></tr></thead><tbody>' + mistakes.map(m => '<tr><td>' + esc(m[0]) + '</td><td>' + esc(m[1]) + '</td></tr>').join('') + '</tbody></table></div>' : '') : '');
        if (final) { try { const h = JSON.parse(localStorage.getItem('sit:typing') || '[]'); h.unshift({ d: new Date().toLocaleDateString('en-GB'), net: Math.round(net), acc: +acc.toFixed(1), m: dur / 60 }); localStorage.setItem('sit:typing', JSON.stringify(h.slice(0, 10))); } catch (e) {} hist(); }
    }
    function hist() { let h = []; try { h = JSON.parse(localStorage.getItem('sit:typing') || '[]'); } catch (e) {} $('#ttHist').innerHTML = h.length ? '<h3>Your last tests</h3><ul class="t-list">' + h.map(r => '<li>' + r.d + ' · ' + r.m + ' min · <b>' + r.net + ' WPM</b> · ' + r.acc + '%</li>').join('') + '</ul>' : ''; }
    $('#ttIn').addEventListener('input', () => {
        if (done) return;
        if (!running) { running = true; start = Date.now(); timer = setInterval(() => { const left = dur - (Date.now() - start) / 1000; $('#ttTime').textContent = fmtT(Math.max(0, left)); stats(false); if (left <= 0) finish(); }, 250); }
        paint(); if ($('#ttIn').value.length >= target.length) finish();
    });
    $('#ttIn').addEventListener('paste', e => e.preventDefault());
    function finish() { clearInterval(timer); running = false; done = true; $('#ttIn').disabled = true; stats(true); }
    $('#ttDur').addEventListener('change', () => { dur = +$('#ttDur').value * 60; make(); });
    $('#ttKind').addEventListener('change', () => { $('#ttCustomW').hidden = $('#ttKind').value !== 'custom'; make(); });
    $('#ttCustom').addEventListener('change', make);
    $('#ttNew').addEventListener('click', make); $('#ttStop').addEventListener('click', () => running && finish());
    dur = +$('#ttDur').value * 60; make(); hist();
})();
