(function () {
    'use strict';
    const { $, copy } = window.SIT;
    if (!$('#pwOut')) return;
    const WORDS = 'apple river mango tiger cloud paper train window garden silver rocket pencil candle forest butter yellow orange purple planet bridge castle dragon eagle falcon guitar hammer island jungle kettle ladder magnet needle ocean parrot pillow puzzle rabbit saddle shadow spider sugar summer sunset teapot ticket tomato tunnel turtle velvet violin wallet winter zebra anchor basket blanket bottle button camera carpet cactus cherry coffee copper cotton desert doctor donkey engine fabric feather finger flower ginger glacier goblet honey jacket lemon lizard marble meadow melody mirror monkey muffin noodle number onion orbit oyster palace pepper pirate pocket potato powder prism quartz radio raisin record ribbon saffron salmon school season signal sketch spoon square statue stone storm string sunny table temple thunder tiger timber tulip uncle valley vapor village walnut water whale wheat willow wizard yogurt bamboo banyan cobra lotus mustard jasmine monsoon peacock rickshaw tabla sitar chutney kolkata hilsa tram ganga'.split(' ');
    const SETS = { up: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lo: 'abcdefghijklmnopqrstuvwxyz', di: '0123456789', sy: '!@#$%^&*-_=+?' };
    const AMB = /[0O1lI|]/g;
    const rnd = n => { const a = new Uint32Array(1); const lim = Math.floor(4294967296 / n) * n; do { crypto.getRandomValues(a); } while (a[0] >= lim); return a[0] % n; };
    let mode = 'pw', current = '';
    function gen() {
        if (mode === 'pw') {
            const ex = $('#excl').value; const len = +$('#len').value; let pools = Object.keys(SETS).filter(k => $('#' + k).checked).map(k => { let p = $('#amb').checked ? SETS[k].replace(AMB, '') : SETS[k]; return ex ? p.split('').filter(ch => ex.indexOf(ch) < 0).join('') : p; }).filter(Boolean);
            if (!pools.length) { pools = [SETS.lo]; $('#lo').checked = true; }
            const all = pools.join(''); const chars = pools.map(p => p[rnd(p.length)]);
            while (chars.length < len) chars.push(all[rnd(all.length)]);
            for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
            current = chars.join('');
        } else {
            const n = +$('#words').value, cap = $('#ppCap').checked;
            const w = Array.from({ length: n }, () => { const x = WORDS[rnd(WORDS.length)]; return cap ? x[0].toUpperCase() + x.slice(1) : x; });
            if ($('#ppNum').checked) w.splice(rnd(n + 1), 0, String(rnd(90) + 10));
            current = w.join($('#sep').value);
        }
        $('#pwOut').textContent = current;
        strengthShow();
        return current;
    }
    function strengthShow() {
        const s = strength(current, mode === 'pp' ? +$('#words').value : 0);
        $('#pwBar').style.width = s.pct + '%'; $('#pwInfo').textContent = s.label + ' · would take ' + s.time + ' to guess by computer.';
    }
    function strength(p, words) {
        let bits;
        if (words) bits = words * Math.log2(WORDS.length) + (/\d/.test(p) ? 6.5 : 0);
        else {
            let pool = 0; if (/[a-z]/.test(p)) pool += 26; if (/[A-Z]/.test(p)) pool += 26; if (/\d/.test(p)) pool += 10; if (/[^A-Za-z0-9]/.test(p)) pool += 20;
            bits = p.length * Math.log2(Math.max(pool, 1));
            if (/^(?:password|admin|qwerty|abc|123|iloveyou|welcome)/i.test(p) || /(.)\1{2,}/.test(p) || /(?:0123|1234|2345|3456|4567|5678|6789|abcd|qwer)/i.test(p)) bits = Math.min(bits, 20);
            if (/^\d+$/.test(p)) bits = Math.min(bits, p.length * 3.32);
            if (/(19|20)\d{2}/.test(p) && p.length < 12) bits -= 8;
        }
        const secs = Math.pow(2, Math.max(0, bits)) / 1e10 / 2;
        const pl = (n, u) => n + ' ' + u + (n === 1 ? '' : 's');
        const t = secs < 1 ? 'less than a second' : secs < 60 ? pl(Math.round(secs), 'second') : secs < 3600 ? pl(Math.round(secs / 60), 'minute') : secs < 86400 ? pl(Math.round(secs / 3600), 'hour') : secs < 86400 * 365 ? pl(Math.round(secs / 86400), 'day') : secs < 86400 * 365 * 1e6 ? Math.round(secs / 31536000).toLocaleString('en-IN') + ' years' : 'millions of years';
        const label = bits < 35 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Strong' : 'Very strong';
        return { bits, pct: Math.min(100, bits / 1.1), label, time: t };
    }
    ['len', 'up', 'lo', 'di', 'sy', 'amb', 'excl', 'words', 'ppNum', 'ppCap', 'sep'].forEach(id => $('#' + id).addEventListener('input', () => { $('#lenV').textContent = $('#len').value; $('#wordsV').textContent = $('#words').value; gen(); }));
    $('#pwNew').addEventListener('click', gen);
    $('#pwCopy').addEventListener('click', e => copy(current, e.currentTarget));
    $('#pwBulk').addEventListener('click', () => {
        const keep = current, list = [];
        for (let i = 0; i < 10; i++) list.push(gen());
        current = keep; $('#pwOut').textContent = keep; strengthShow();
        $('#bulkOut').innerHTML = '<div class="t-table-wrap"><table class="t-table"><tbody>' + list.map(p => '<tr><td class="t-mono">' + p.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</td></tr>').join('') + '</tbody></table></div><div class="t-actions"><button type="button" class="t-btn small" id="bulkCopy"><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy all</button></div>';
        $('#bulkCopy').addEventListener('click', e => copy(list.join('\n'), e.currentTarget));
    });
    async function sha1(t) { const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t)); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase(); }
    $('#pwned').addEventListener('click', async () => {
        const p = $('#chk').value || current, o = $('#pwnedOut');
        if (!p) { o.innerHTML = '<p class="t-note">Type a password above first.</p>'; return; }
        o.innerHTML = '<p class="t-note">Checking…</p>';
        try {
            const h = await sha1(p), r = await fetch('https://api.pwnedpasswords.com/range/' + h.slice(0, 5), { headers: { 'Add-Padding': 'true' } });
            const line = (await r.text()).split('\n').find(l => l.split(':')[0] === h.slice(5));
            const n = line ? parseInt(line.split(':')[1], 10) : 0;
            o.innerHTML = n ? '<p class="t-err"><strong>Found in ' + n.toLocaleString('en-IN') + ' leaks.</strong> Do not use this password anywhere. Change it wherever you have used it.</p>' : '<p class="t-ok"><i class="fa-solid fa-check" aria-hidden="true"></i> Not found in known data leaks.' + ($('#chk').value ? '' : ' (checked the generated password)') + '</p>';
        } catch (e) { o.innerHTML = '<p class="t-warn">The leak check service could not be reached. Try again later.</p>'; }
    });
    document.querySelector('[role="tablist"]').addEventListener('tabchange', e => { mode = e.detail.id === 'tab-pp' ? 'pp' : 'pw'; gen(); });
    $('#chk').addEventListener('input', e => {
        const p = e.target.value; if (!p) { $('#chkOut').innerHTML = ''; return; }
        const s = strength(p, 0), tips = [];
        if (p.length < 12) tips.push('Make it at least 12 characters long.');
        if (!/[A-Z]/.test(p) || !/[a-z]/.test(p)) tips.push('Mix capital and small letters.');
        if (!/\d/.test(p)) tips.push('Add numbers.');
        if (!/[^A-Za-z0-9]/.test(p)) tips.push('Add a symbol such as ! or #.');
        if (/(19|20)\d{2}|\d{10}/.test(p)) tips.push('Avoid years and phone numbers.');
        $('#chkOut').innerHTML = '<div class="t-meter"><span style="width:' + s.pct + '%"></span></div><p class="t-note"><strong>' + s.label + '</strong> · ' + s.time + ' to guess.</p>' + (tips.length ? '<ul class="t-list">' + tips.map(t => '<li><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>' + t + '</span></li>').join('') + '</ul>' : '');
    });
    gen();
})();
