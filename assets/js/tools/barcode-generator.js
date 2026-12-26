(function () {
    'use strict';
    const { $, esc, download, persist, loadScript, printDoc, canvasBlob } = window.SIT;
    const form = $('#bcForm'); if (!form) return;
    const g = n => form.elements[n].value;
    function make(el, value, extra) {
        window.JsBarcode(el, value, Object.assign({ format: g('fmt'), displayValue: form.elements.text.checked, height: +g('h'), width: +g('w'), margin: 8, fontSize: 16, font: 'Arial', background: '#ffffff', lineColor: '#000000' }, extra || {}));
    }
    /* EAN-13 / EAN-8 / UPC check digit, so the visitor can type 12 digits */
    function check(v) { const f = g('fmt'), L = { EAN13: 12, EAN8: 7, UPC: 11 }[f]; if (!L || !/^\d+$/.test(v) || v.length !== L) return v; const d = v.split('').map(Number); let s = 0; d.forEach((x, i) => { s += x * ((L - i) % 2 ? 3 : 1); }); return v + ((10 - s % 10) % 10); }
    function items() { return g('vals').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const p = l.split('|').map(x => x.trim()); return { v: check(p[0]), name: p[1] || g('name'), price: p[2] || g('price') }; }); }
    async function run() {
        await loadScript('/assets/vendor/jsbarcode.min.js');
        const list = items(), out = $('#bcOut'); out.innerHTML = ''; let bad = 0;
        list.slice(0, 30).forEach(it => {
            const box = document.createElement('div'); box.className = 'bc-label';
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            try { make(svg, it.v); } catch (e) { bad++; box.innerHTML = '<p class="t-warn">“' + esc(it.v) + '” is not valid for ' + esc(g('fmt')) + '.</p>'; out.appendChild(box); return; }
            box.innerHTML = (it.name ? '<b>' + esc(it.name) + '</b>' : ''); box.appendChild(svg); if (it.price) box.insertAdjacentHTML('beforeend', '<span class="bc-price">' + esc(/^\d/.test(it.price) ? '₹' + it.price : it.price) + '</span>');
            out.appendChild(box);
        });
        $('#bcMsg').textContent = list.length ? list.length + ' barcode' + (list.length > 1 ? 's' : '') + (bad ? ', ' + bad + ' not valid' : '') + (list.length > 30 ? ' (showing first 30)' : '') : 'Type a code to begin.';
    }
    const hints = { CODE128: 'Any letters and numbers. Most common for shop stock.', EAN13: '12 or 13 digits. Used on retail products; the last digit is a check digit added for you.', EAN8: '7 or 8 digits, for small packs.', UPC: '11 or 12 digits (US products).', CODE39: 'Capital letters, numbers and - . $ / + %. Used on ID cards and older scanners.', ITF14: '13 or 14 digits, for cartons.' };
    form.addEventListener('input', () => { $('#bcHint').textContent = hints[g('fmt')]; run(); });
    $('#bcSvg').addEventListener('click', () => { const s = $('#bcOut svg'); if (s) download(new Blob([new XMLSerializer().serializeToString(s)], { type: 'image/svg+xml' }), 'barcode.svg'); });
    $('#bcPng').addEventListener('click', async () => {
        const v = items()[0]; if (!v) return; const c = document.createElement('canvas'); make(c, v.v, { width: +g('w') * 3, height: +g('h') * 3, fontSize: 44, margin: 24 }); download(await canvasBlob(c, 'image/png'), 'barcode-' + v.v + '.png');
    });
    $('#bcPrint').addEventListener('click', () => {
        const [w, h] = g('label').split('x').map(Number), copies = Math.max(1, +g('copies') || 1), list = items(); let html = '';
        list.forEach(it => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); try { make(s, it.v); } catch (e) { return; } const one = '<div class="l">' + (it.name ? '<b>' + esc(it.name) + '</b>' : '') + new XMLSerializer().serializeToString(s) + (it.price ? '<i>' + esc(/^\d/.test(it.price) ? '₹' + it.price : it.price) + '</i>' : '') + '</div>'; for (let i = 0; i < copies; i++) html += one; });
        printDoc('Barcode labels', '.g{display:flex;flex-wrap:wrap;gap:2mm}.l{width:' + w + 'mm;height:' + h + 'mm;border:0.2mm dashed #bbb;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;padding:1mm;text-align:center}.l b{font-size:7.5pt;white-space:nowrap;overflow:hidden;max-width:100%}.l svg{max-width:100%;max-height:' + (h * 0.62) + 'mm;height:auto}.l i{font-style:normal;font-weight:700;font-size:9pt}', '<div class="g">' + html + '</div>', { margin: '8mm' });
    });
    persist(form, 'barcode'); $('#bcHint').textContent = hints[g('fmt')]; run();
})();
