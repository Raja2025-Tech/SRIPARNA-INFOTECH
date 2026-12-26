(function () {
    'use strict';
    const { $, copy, download, fmt } = window.SIT;
    const ta = $('#txIn'); if (!ta) return;
    try { ta.value = localStorage.getItem('sit:text') || ''; } catch (e) {}
    const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
    function stats() {
        const t = ta.value, words = (t.match(/[\p{L}\p{N}\p{M}'’-]+/gu) || []).length, chars = seg ? [...seg.segment(t)].length : [...t].length;
        const noSp = seg ? [...seg.segment(t.replace(/\s/g, ''))].length : t.replace(/\s/g, '').length;
        const sent = (t.match(/[^.!?।]+[.!?।]+/g) || []).length || (t.trim() ? 1 : 0), paras = t.split(/\n\s*\n/).filter(p => p.trim()).length;
        const bn = (t.match(/[\u0980-\u09FF]/g) || []).length, hi = (t.match(/[\u0900-\u097F]/g) || []).length, en = (t.match(/[A-Za-z]/g) || []).length;
        const st = (b, s) => '<div class="t-stat"><b>' + b + '</b><span>' + s + '</span></div>';
        $('#txStats').innerHTML = '<div class="t-stats">' + st(fmt(words, 0), 'words') + st(fmt(chars, 0), 'characters') + st(fmt(noSp, 0), 'without spaces') + st(sent, 'sentences') + st(paras, 'paragraphs') + st(Math.max(1, Math.round(words / 200)) + ' min', 'reading time') + '</div>' +
            (t.trim() ? '<p class="t-note">Letters: ' + [en && 'English ' + en, bn && 'বাংলা ' + bn, hi && 'हिन्दी ' + hi].filter(Boolean).join(' · ') + ' · SMS: ' + (/[^\x00-\x7F]/.test(t) ? Math.ceil(chars / 70) + ' message(s) (Unicode, 70 per SMS)' : Math.ceil(chars / 160) + ' message(s)') + '</p>' : '');
        try { localStorage.setItem('sit:text', t); } catch (e) {}
    }
    const title = s => s.toLowerCase().replace(/(^|[\s(“"'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    const OPS = {
        upper: t => t.toUpperCase(), lower: t => t.toLowerCase(), title, sentence: t => t.toLowerCase().replace(/(^\s*|[.!?।]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()),
        spaces: t => t.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim(), lines: t => t.replace(/\n{2,}/g, '\n').trim(), join: t => t.replace(/\s*\n\s*/g, ' ').trim(),
        dedupe: t => [...new Set(t.split('\n'))].join('\n'), sort: t => t.split('\n').sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join('\n'), reverse: t => t.split('\n').reverse().join('\n'),
        number: t => t.split('\n').map((l, i) => (i + 1) + '. ' + l).join('\n'), nonum: t => t.split('\n').map(l => l.replace(/^\s*(\d+[.)]|[-•*])\s+/, '')).join('\n'),
        emails: t => (t.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || []).join('\n'), phones: t => [...new Set((t.match(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/g) || []).map(p => p.replace(/\D/g, '').slice(-10)))].join('\n'),
        smart: t => t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/\u00A0/g, ' ')
    };
    document.querySelectorAll('[data-tx]').forEach(b => b.addEventListener('click', () => { const prev = ta.value; ta.value = OPS[b.dataset.tx](ta.value); ta._undo = prev; $('#txUndo').disabled = false; stats(); }));
    $('#txUndo').addEventListener('click', () => { if (ta._undo != null) { ta.value = ta._undo; ta._undo = null; $('#txUndo').disabled = true; stats(); } });
    $('#txFind').addEventListener('click', () => { const f = $('#txF').value; if (!f) return; const prev = ta.value; const re = $('#txCase').checked ? new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); const n = (prev.match(re) || []).length; ta.value = prev.replace(re, $('#txR').value); ta._undo = prev; $('#txUndo').disabled = false; $('#txFindMsg').textContent = n + ' replaced'; stats(); });
    $('#txCopy').addEventListener('click', e => copy(ta.value, e.currentTarget));
    $('#txSave').addEventListener('click', () => download(new Blob([ta.value], { type: 'text/plain;charset=utf-8' }), 'text.txt'));
    $('#txClear').addEventListener('click', () => { ta._undo = ta.value; ta.value = ''; $('#txUndo').disabled = false; stats(); });
    ta.addEventListener('input', stats); stats();
})();
