(function () {
    'use strict';
    const { $, esc, download, copy } = window.SIT;
    if (!$('#ldNames')) return;
    // crypto-strong, unbiased random integer in [0, n)
    const rand = n => { const lim = Math.floor(0x100000000 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
    const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    try { $('#ldNames').value = localStorage.getItem('sit:draw') || ''; } catch (e) {}
    const names = () => { let l = $('#ldNames').value.split(/\n|,/).map(s => s.trim()).filter(Boolean); if ($('#ldUniq').checked) l = [...new Set(l)]; return l; };
    const log = [];
    function record(kind, res) { const t = new Date().toLocaleString('en-IN'); log.unshift({ t, kind, res }); $('#ldLog').innerHTML = '<h3>Draw record</h3><ol class="t-list">' + log.map(l => '<li><b>' + esc(l.kind) + '</b> · ' + esc(l.t) + ' · ' + esc(l.res.join(', ')) + '</li>').join('') + '</ol>'; $('#ldExport').hidden = false; }
    function reveal(list, label) {
        const out = $('#ldOut'); let k = 0; const pool = names(); $('#ldPick').disabled = true;
        const spin = setInterval(() => { out.innerHTML = '<div class="ld-big">' + esc(pool[rand(pool.length)] || '') + '</div>'; if (++k > 18) { clearInterval(spin); out.innerHTML = list.map((w, i) => '<div class="ld-big' + (i ? ' sm' : '') + '">' + (list.length > 1 ? (i + 1) + '. ' : '') + esc(w) + '</div>').join(''); $('#ldPick').disabled = false; record(label, list); } }, 60);
    }
    $('#ldPick').addEventListener('click', () => {
        const l = names(), n = Math.max(1, Math.min(l.length, +$('#ldN').value || 1)); if (!l.length) return $('#ldOut').innerHTML = '<p class="t-warn">Add names or ticket numbers first.</p>';
        const w = shuffle(l).slice(0, n); if ($('#ldRemove').checked) { const set = new Set(w); $('#ldNames').value = l.filter(x => !set.has(x)).join('\n'); save(); }
        reveal(w, n > 1 ? n + ' winners' : 'Winner');
    });
    $('#ldNum').addEventListener('click', () => { const a = Math.floor(+$('#ldMin').value), b = Math.floor(+$('#ldMax').value), c = Math.min(500, Math.max(1, +$('#ldCnt').value)); if (b < a) return; const span = b - a + 1, res = []; if ($('#ldNoRep').checked && c <= span) { const s = new Set(); while (s.size < c) s.add(a + rand(span)); res.push(...s); } else for (let i = 0; i < c; i++) res.push(a + rand(span)); $('#ldNumOut').innerHTML = '<div class="ld-big">' + res.join(', ') + '</div>'; record('Numbers ' + a + '–' + b, res.map(String)); });
    $('#ldTeams').addEventListener('click', () => { const l = shuffle(names()), t = Math.max(2, +$('#ldT').value || 2), teams = Array.from({ length: t }, () => []); l.forEach((x, i) => teams[i % t].push(x)); $('#ldTeamOut').innerHTML = teams.map((m, i) => '<div class="t-panel ld-team"><h3>Team ' + (i + 1) + '</h3><p>' + m.map(esc).join('<br>') + '</p></div>').join(''); record(t + ' teams', teams.map((m, i) => 'T' + (i + 1) + ': ' + m.join(' / '))); });
    $('#ldCoin').addEventListener('click', () => { const r = rand(2) ? 'Heads' : 'Tails'; $('#ldCoinOut').textContent = r; record('Coin', [r]); });
    $('#ldDice').addEventListener('click', () => { const r = String(1 + rand(6)); $('#ldCoinOut').textContent = '🎲 ' + r; record('Dice', [r]); });
    const save = () => { try { localStorage.setItem('sit:draw', $('#ldNames').value); } catch (e) {} $('#ldCount').textContent = names().length + ' entries'; };
    $('#ldNames').addEventListener('input', save); save();
    $('#ldExport').addEventListener('click', () => download(new Blob(['Time,Draw,Result\n' + log.map(l => '"' + l.t + '","' + l.kind + '","' + l.res.join(' | ').replace(/"/g, "'") + '"').join('\n')], { type: 'text/csv' }), 'lucky-draw-record.csv'));
    $('#ldCopy').addEventListener('click', e => copy($('#ldOut').innerText, e.currentTarget));
})();
