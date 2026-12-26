(function () {
    'use strict';
    const { $ } = window.SIT;
    const ov = $('#stOv'); if (!ov) return;
    const T = [['#000000', 'Black — bright dots are stuck pixels; glow at edges is backlight bleed'], ['#ffffff', 'White — dark dots are dead pixels; check for yellow or dim patches'], ['#ff0000', 'Red'], ['#00ff00', 'Green'], ['#0000ff', 'Blue'], ['#808080', 'Grey 50% — look for uneven patches and lines'],
        ['linear-gradient(90deg,#000,#fff)', 'Grey gradient — should be smooth, no bands'], ['linear-gradient(90deg,red,yellow,lime,cyan,blue,magenta,red)', 'Colour gradient'], ['repeating-conic-gradient(#000 0 25%,#fff 0 50%) 0 0/2px 2px', 'Fine checkerboard — flicker or shimmer means a timing problem'], ['repeating-linear-gradient(90deg,#000 0 1px,#fff 1px 2px)', 'Vertical lines — sharpness and scaling'], ['grid', 'Grid — straight lines, no bending'], ['walk', 'Cycling colours — can unstick a stuck pixel; run 10–20 minutes']];
    let i = 0, walk = null;
    function show(k) {
        i = (k + T.length) % T.length; clearInterval(walk); ov.className = 'st-ov'; ov.style.background = '';
        const [bg, label] = T[i];
        if (bg === 'grid') ov.classList.add('st-grid');
        else if (bg === 'walk') { let c = 0; const cols = ['#f00', '#0f0', '#00f', '#fff', '#000']; walk = setInterval(() => { ov.style.background = cols[c++ % 5]; }, 70); }
        else ov.style.background = bg;
        $('#stLabel').textContent = (i + 1) + '/' + T.length + ' · ' + label + ' · tap or → for next, Esc to exit';
    }
    async function start(k) { ov.hidden = false; show(k); try { await ov.requestFullscreen(); } catch (e) {} $('#stLabel').hidden = false; setTimeout(() => { $('#stLabel').hidden = true; }, 3500); }
    function stop() { ov.hidden = true; clearInterval(walk); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    document.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => start(+b.dataset.st)));
    ov.addEventListener('click', e => { show(i + (e.clientX < innerWidth / 3 ? -1 : 1)); $('#stLabel').hidden = false; clearTimeout(ov._t); ov._t = setTimeout(() => { $('#stLabel').hidden = true; }, 2500); });
    document.addEventListener('keydown', e => { if (ov.hidden) return; if (e.key === 'Escape') stop(); if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); show(i + 1); } if (e.key === 'ArrowLeft') show(i - 1); });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !ov.hidden) stop(); });
    $('#stInfo').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + screen.width + ' × ' + screen.height + '</b><span>screen size in CSS pixels</span></div><div class="t-stat"><b>' + Math.round(screen.width * devicePixelRatio) + ' × ' + Math.round(screen.height * devicePixelRatio) + '</b><span>real pixels (approx.)</span></div><div class="t-stat"><b>' + devicePixelRatio + '×</b><span>pixel ratio / scaling</span></div><div class="t-stat"><b id="stHz">…</b><span>refresh rate</span></div></div>';
    let n = 0, t0 = 0; const f = t => { if (!t0) t0 = t; n++; if (t - t0 < 1000) requestAnimationFrame(f); else $('#stHz').textContent = Math.round(n * 1000 / (t - t0) / 5) * 5 + ' Hz'; }; requestAnimationFrame(f);
})();
