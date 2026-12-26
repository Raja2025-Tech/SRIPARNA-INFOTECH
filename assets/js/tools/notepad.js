(function () {
    'use strict';
    const { $, esc, download } = window.SIT;
    const ta = $('#npText'); if (!ta) return;
    const K = 'sit:notes'; let notes = [], cur = 0, t = null;
    try { notes = JSON.parse(localStorage.getItem(K) || '[]'); } catch (e) {}
    if (!notes.length) notes = [{ id: Date.now(), text: '', at: Date.now() }];
    const title = n => (n.text.split('\n').find(l => l.trim()) || 'Empty note').slice(0, 40);
    const saveAll = () => { try { localStorage.setItem(K, JSON.stringify(notes)); $('#npSaved').textContent = 'Saved on this device · ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }); } catch (e) { $('#npSaved').textContent = 'Could not save — storage is full.'; } };
    function list() {
        const q = $('#npQ').value.toLowerCase();
        $('#npList').innerHTML = notes.map((n, i) => ({ n, i })).filter(x => !q || x.n.text.toLowerCase().includes(q)).sort((a, b) => ((b.n.pin ? 1 : 0) - (a.n.pin ? 1 : 0)) || (b.n.at - a.n.at)).map(x => '<button type="button" class="np-item' + (x.i === cur ? ' on' : '') + '" data-i="' + x.i + '"><b>' + (x.n.pin ? '📌 ' : '') + esc(title(x.n)) + '</b><span>' + new Date(x.n.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' + (x.n.text.match(/\S+/g) || []).length + ' words</span></button>').join('');
    }
    function open(i) { cur = i; ta.value = notes[i].text; $('#npPin').classList.toggle('primary', !!notes[i].pin); list(); }
    ta.addEventListener('input', () => { notes[cur].text = ta.value; notes[cur].at = Date.now(); clearTimeout(t); t = setTimeout(() => { saveAll(); list(); }, 400); });
    $('#npList').addEventListener('click', e => { const b = e.target.closest('.np-item'); if (b) open(+b.dataset.i); });
    $('#npNew').addEventListener('click', () => { notes.push({ id: Date.now(), text: '', at: Date.now() }); open(notes.length - 1); saveAll(); ta.focus(); });
    $('#npDel').addEventListener('click', () => { if (!confirm('Delete this note? This cannot be undone.')) return; notes.splice(cur, 1); if (!notes.length) notes.push({ id: Date.now(), text: '', at: Date.now() }); open(Math.min(cur, notes.length - 1)); saveAll(); });
    $('#npPin').addEventListener('click', () => { notes[cur].pin = !notes[cur].pin; open(cur); saveAll(); });
    $('#npQ').addEventListener('input', list);
    $('#npTxt').addEventListener('click', () => download(new Blob([ta.value], { type: 'text/plain;charset=utf-8' }), title(notes[cur]).replace(/[^\w\u0980-\u09FF\u0900-\u097F -]/g, '').trim().replace(/\s+/g, '-').replace(/^$/, 'note') + '.txt'));
    $('#npAll').addEventListener('click', () => download(new Blob([JSON.stringify(notes, null, 1)], { type: 'application/json' }), 'my-notes-backup.json'));
    $('#npImp').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const add = JSON.parse(await f.text()); if (Array.isArray(add)) { notes = notes.concat(add.filter(n => n && typeof n.text === 'string')); saveAll(); open(notes.length - 1); } } catch (er) { alert('That file is not a notes backup.'); } e.target.value = ''; });
    $('#npSize').addEventListener('input', e => { ta.style.fontSize = e.target.value + 'px'; });
    open(notes.length - 1); saveAll();
})();
