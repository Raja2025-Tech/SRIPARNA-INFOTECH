(function () {
    'use strict';
    const { $, num, fmt, persist, val } = window.SIT;
    const form = $('#ageForm'); if (!form) return;
    const d = s => { const [y, m, dd] = s.split('-').map(Number); return new Date(y, m - 1, dd); };
    const iso = dt => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
    const long = dt => dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
    const today = iso(new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 6e4));
    function diff(a, b) {
        let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), dd = b.getDate() - a.getDate();
        if (dd < 0) { m--; dd += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
        if (m < 0) { y--; m += 12; }
        return { y, m, d: dd };
    }
    const daysBetween = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
    const stat = (b, s, hl) => '<div class="t-stat' + (hl ? ' hl' : '') + '"><b>' + b + '</b><span>' + s + '</span></div>';

    function age() {
        const dob = val(form, 'dob'), on = val(form, 'on'); const out = $('#ageOut');
        $('#relaxCW').hidden = val(form, 'relax') !== 'custom';
        if (!dob || !on) { out.innerHTML = '<p class="t-note">Enter both dates.</p>'; return; }
        const a = d(dob), b = d(on);
        if (b < a) { out.innerHTML = '<p class="t-warn">The "as on" date is before the date of birth.</p>'; return; }
        const r = diff(a, b), days = daysBetween(a, b);
        let next = new Date(b.getFullYear(), a.getMonth(), a.getDate()); if (next <= b) next = new Date(b.getFullYear() + 1, a.getMonth(), a.getDate());
        const minA = val(form, 'minA'), maxA = val(form, 'maxA'), relax = val(form, 'relax') === 'custom' ? num(val(form, 'relaxC')) : num(val(form, 'relax'));
        let v = '';
        if (minA !== '' || maxA !== '') {
            const lo = minA === '' ? 0 : num(minA), hi = maxA === '' ? 200 : num(maxA) + relax;
            const tooYoung = r.y < lo, tooOld = r.y > hi;
            const lastDob = new Date(b.getFullYear() - hi - 1, b.getMonth(), b.getDate() + 1);
            const firstDob = new Date(b.getFullYear() - lo, b.getMonth(), b.getDate());
            const left = new Date(a.getFullYear() + hi + 1, a.getMonth(), a.getDate());
            v = tooYoung ? '<p class="t-verdict bad">Below the minimum age of ' + lo + ' on this date.</p>' :
                tooOld ? '<p class="t-verdict bad">Above the maximum age of ' + hi + ' on this date.</p>' :
                '<p class="t-verdict good">Within the age limit' + (relax ? ' (with ' + relax + ' years relaxation, up to ' + hi + ')' : '') + '.</p>';
            if (!tooOld && maxA !== '') v += '<p class="t-note">You stay under the upper limit for cut-off dates up to ' + long(new Date(left - 864e5)) + '.</p>';
            v += '<p class="t-note">Born between ' + long(lastDob) + ' and ' + long(firstDob) + ' is usually within ' + lo + '–' + hi + ' years on this date. The notice\'s own birth-date range always wins.</p>';
        }
        out.innerHTML = v + '<div class="t-stats">' + stat(r.y + ' y ' + r.m + ' m ' + r.d + ' d', 'age on ' + long(b), true) + stat(fmt(days, 0), 'days old') + stat(fmt(r.y * 12 + r.m, 0), 'months old') +
            stat(daysBetween(b, next) + ' days', 'to next birthday (' + next.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ')') + '</div>' +
            '<p class="t-note">Born on a ' + a.toLocaleDateString('en-IN', { weekday: 'long' }) + '.</p>';
    }
    form.elements.on.value = today;
    persist(form, 'age2'); form.addEventListener('input', age); age();

    const df = $('#diffForm');
    if (df) {
        df.elements.d1.value = today; df.elements.d2.value = iso(new Date(new Date(today).getFullYear(), 11, 31));
        const run = () => {
            if (!df.elements.d1.value || !df.elements.d2.value) return;
            let a = d(df.elements.d1.value), b = d(df.elements.d2.value); const neg = b < a; if (neg) [a, b] = [b, a];
            const incl = df.elements.incl.checked ? 1 : 0, n = daysBetween(a, b) + incl, r = diff(a, b);
            let monSat = 0, monFri = 0; for (let i = 0; i < n; i++) { const x = new Date(a.getFullYear(), a.getMonth(), a.getDate() + i).getDay(); if (x) monSat++; if (x && x < 6) monFri++; }
            $('#diffOut').innerHTML = '<div class="t-stats">' + stat(fmt(n, 0) + ' days', (neg ? 'backwards · ' : '') + r.y + ' y ' + r.m + ' m ' + r.d + ' d', true) + stat(fmt(n / 7, 1), 'weeks') + stat(fmt(monSat, 0), 'days Mon–Sat') + stat(fmt(monFri, 0), 'days Mon–Fri') + '</div><p class="t-note">Public holidays are not taken out.</p>';
        };
        persist(df, 'datediff'); df.addEventListener('input', run); run();
    }
    const af = $('#addForm');
    if (af) {
        af.elements.a0.value = today;
        const run = () => {
            if (!af.elements.a0.value) return;
            const start = d(af.elements.a0.value), n = Math.round(num(af.elements.aN.value)), t = val(af, 'aT');
            let x = new Date(start), left = Math.abs(n), step = n < 0 ? -1 : 1;
            if (t === 'all') x.setDate(x.getDate() + n);
            else while (left > 0) { x.setDate(x.getDate() + step); const w = x.getDay(); if (w === 0 || (t === 'weekdays' && w === 6)) continue; left--; }
            $('#addOut').innerHTML = '<div class="t-stats">' + stat(long(x), (n < 0 ? Math.abs(n) + ' days before ' : n + ' days after ') + long(start), true) + '</div>';
        };
        persist(af, 'dateadd'); af.addEventListener('input', run); run();
    }
})();
