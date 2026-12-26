(function () {
    'use strict';
    const { $, num, fmt, persist, val } = window.SIT;
    const form = $('#ageForm'); if (!form) return;
    const d = s => { const [y, m, dd] = s.split('-').map(Number); return new Date(y, m - 1, dd); };
    const long = dt => dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    function diff(a, b) {
        let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), dd = b.getDate() - a.getDate();
        if (dd < 0) { m--; dd += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
        if (m < 0) { y--; m += 12; }
        return { y, m, d: dd };
    }
    function run() {
        const dob = val(form, 'dob'), on = val(form, 'on'); const out = $('#ageOut');
        if (!dob || !on) { out.innerHTML = '<p class="t-note">Enter both dates.</p>'; return; }
        const a = d(dob), b = d(on);
        if (b < a) { out.innerHTML = '<p class="t-warn">The "as on" date is before the date of birth.</p>'; return; }
        const r = diff(a, b), days = Math.round((b - a) / 864e5);
        let next = new Date(b.getFullYear(), a.getMonth(), a.getDate()); if (next <= b) next = new Date(b.getFullYear() + 1, a.getMonth(), a.getDate());
        const minA = val(form, 'minA'), maxA = val(form, 'maxA'), relax = num(val(form, 'relax'));
        let v = '';
        if (minA !== '' || maxA !== '') {
            const lo = minA === '' ? 0 : num(minA), hi = maxA === '' ? 200 : num(maxA) + relax;
            const tooYoung = r.y < lo, tooOld = r.y > hi;
            const lastDob = new Date(b.getFullYear() - hi - 1, b.getMonth(), b.getDate() + 1);
            const firstDob = new Date(b.getFullYear() - lo, b.getMonth(), b.getDate());
            v = tooYoung ? '<p class="t-verdict bad">Below the minimum age of ' + lo + ' on this date.</p>' :
                tooOld ? '<p class="t-verdict bad">Above the maximum age of ' + hi + ' on this date.</p>' :
                '<p class="t-verdict good">Within the age limit' + (relax ? ' (with ' + relax + ' years relaxation)' : '') + '.</p>';
            v += '<p class="t-note">Born between ' + long(lastDob) + ' and ' + long(firstDob) + ' is usually within ' + lo + '–' + hi + ' years on this date. The notice\'s own birth-date range always wins.</p>';
        }
        out.innerHTML = v + '<div class="t-stats"><div class="t-stat hl"><b>' + r.y + ' y ' + r.m + ' m ' + r.d + ' d</b><span>age on ' + long(b) + '</span></div>' +
            '<div class="t-stat"><b>' + fmt(days, 0) + '</b><span>days old</span></div><div class="t-stat"><b>' + fmt(r.y * 12 + r.m, 0) + '</b><span>months old</span></div>' +
            '<div class="t-stat"><b>' + Math.round((next - b) / 864e5) + ' days</b><span>to next birthday (' + next.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ')</span></div></div>';
    }
    form.elements.on.value = new Date(Date.now() + 330 * 6e4).toISOString().slice(0, 10);
    persist(form, 'age');
    form.addEventListener('input', run); run();
})();
