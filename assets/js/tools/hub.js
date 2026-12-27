/* Digital Tools hub: filter the tool cards as you type. */
(function () {
    'use strict';
    const q = document.getElementById('hubQ'); if (!q) return;
    const cards = Array.from(document.querySelectorAll('.tool-card[data-q]'));
    q.addEventListener('input', () => {
        const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
        let shown = 0;
        cards.forEach(c => { const ok = !words.length || words.every(w => c.dataset.q.indexOf(w) >= 0); c.hidden = !ok; if (ok) { shown++; c.classList.add('in'); } });
        document.querySelectorAll('.hub-cat .tools-grid, .hub-bn .tools-grid').forEach(g => { const sec = g.closest('section'); if (sec) sec.hidden = words.length > 0 && !g.querySelector('.tool-card:not([hidden])'); });
        document.getElementById('hubNone').hidden = shown > 0;
    });
})();
