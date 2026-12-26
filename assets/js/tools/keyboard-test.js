(function () {
    'use strict';
    const { $, esc } = window.SIT;
    const kb = $('#kbBoard'); if (!kb) return;
    const R = [
        [['Escape', 'Esc'], ['F1'], ['F2'], ['F3'], ['F4'], ['F5'], ['F6'], ['F7'], ['F8'], ['F9'], ['F10'], ['F11'], ['F12'], ['Delete', 'Del', 1.2]],
        [['Backquote', '`'], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫', 2]],
        [['Tab', 'Tab', 1.5], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'], ['KeyY', 'Y'], ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'], ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5]],
        [['CapsLock', 'Caps', 1.8], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyG', 'G'], ['KeyH', 'H'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'], ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2.2]],
        [['ShiftLeft', 'Shift', 2.3], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'], ['KeyB', 'B'], ['KeyN', 'N'], ['KeyM', 'M'], ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 2.7]],
        [['ControlLeft', 'Ctrl', 1.4], ['MetaLeft', 'Win', 1.2], ['AltLeft', 'Alt', 1.2], ['Space', 'Space', 6], ['AltRight', 'Alt', 1.2], ['ContextMenu', 'Menu', 1.1], ['ControlRight', 'Ctrl', 1.3], ['ArrowLeft', '←'], ['ArrowUp', '↑'], ['ArrowDown', '↓'], ['ArrowRight', '→']]
    ];
    const NAV = [['Insert', 'Ins'], ['Home'], ['PageUp', 'PgUp'], ['End'], ['PageDown', 'PgDn'], ['PrintScreen', 'PrtSc'], ['NumLock', 'Num'], ['Numpad0', 'N0'], ['Numpad1', 'N1'], ['Numpad2', 'N2'], ['Numpad3', 'N3'], ['Numpad4', 'N4'], ['Numpad5', 'N5'], ['Numpad6', 'N6'], ['Numpad7', 'N7'], ['Numpad8', 'N8'], ['Numpad9', 'N9'], ['NumpadEnter', 'N⏎'], ['NumpadAdd', 'N+'], ['NumpadSubtract', 'N−'], ['NumpadMultiply', 'N×'], ['NumpadDivide', 'N÷'], ['NumpadDecimal', 'N.']];
    const key = ([c, l, w]) => '<span class="kb-k" data-c="' + c + '" data-w="' + String(w || 1).replace('.', '_') + '">' + esc(l || c) + '</span>';
    kb.innerHTML = R.map(r => '<div class="kb-row">' + r.map(key).join('') + '</div>').join('') + '<div class="kb-row kb-extra">' + NAV.map(key).join('') + '</div>';
    const total = kb.querySelectorAll('.kb-k').length, seen = new Set(), down = {}; let repeats = 0;
    function upd() { $('#kbCount').textContent = seen.size + ' of ' + total + ' keys work'; }
    document.addEventListener('keydown', e => {
        if (e.target.closest && e.target.closest('input,textarea')) return;
        e.preventDefault(); const el = kb.querySelector('[data-c="' + e.code + '"]');
        if (e.repeat) { repeats++; $('#kbRep').textContent = repeats; return; }
        down[e.code] = Date.now(); if (el) el.classList.add('down');
        $('#kbLast').innerHTML = '<b>' + esc(e.key === ' ' ? 'Space' : e.key) + '</b> · code ' + esc(e.code || '?') + ' · keyCode ' + e.keyCode + (e.location ? ' · ' + ['', 'left', 'right', 'numpad'][e.location] : '');
        if (!el && e.code) { const x = document.createElement('span'); x.className = 'kb-k ok'; x.dataset.c = e.code; x.textContent = e.code; kb.querySelector('.kb-extra').appendChild(x); }
    });
    document.addEventListener('keyup', e => {
        const el = kb.querySelector('[data-c="' + e.code + '"]'); if (el) { el.classList.remove('down', 'stuck'); el.classList.add('ok'); }
        seen.add(e.code); delete down[e.code]; upd();
    });
    setInterval(() => { const now = Date.now(); Object.entries(down).forEach(([c, t]) => { if (now - t > 2500) { const el = kb.querySelector('[data-c="' + c + '"]'); if (el) el.classList.add('stuck'); $('#kbWarn').textContent = 'Key "' + c + '" has been held for a while. If you are not pressing it, it may be stuck.'; } }); }, 500);
    $('#kbReset').addEventListener('click', () => { seen.clear(); repeats = 0; $('#kbRep').textContent = 0; kb.querySelectorAll('.kb-k').forEach(k => k.classList.remove('ok', 'down', 'stuck')); $('#kbWarn').textContent = ''; upd(); });
    upd();
})();
