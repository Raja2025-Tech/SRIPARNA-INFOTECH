/* GST bill / quotation maker: items with HSN, qty, rate, GST%; per-rate
   CGST/SGST or IGST summary; amount in words; print or save as PDF. */
(function () {
    'use strict';
    const { $, num, inr, esc, persist, words, event } = window.SIT;
    const form = $('#billForm'); if (!form) return;
    const tb = $('#bItems tbody');
    const RATES = [0, 0.25, 3, 5, 12, 18, 28, 40];
    let rows = [{ d: '', h: '', q: 1, r: 0, g: 18 }];

    function rowHtml(r, i) {
        return '<tr data-i="' + i + '">' +
            '<td data-l="Item"><input class="f-input" data-k="d" value="' + esc(r.d) + '" aria-label="Item ' + (i + 1) + ' description" placeholder="Item"></td>' +
            '<td data-l="HSN/SAC"><input class="f-input" data-k="h" value="' + esc(r.h) + '" aria-label="HSN or SAC" inputmode="numeric"></td>' +
            '<td data-l="Qty"><input class="f-input" type="number" data-k="q" value="' + r.q + '" min="0" step="any" aria-label="Quantity" inputmode="decimal"></td>' +
            '<td data-l="Rate ₹"><input class="f-input" type="number" data-k="r" value="' + r.r + '" min="0" step="any" aria-label="Rate" inputmode="decimal"></td>' +
            '<td data-l="GST"><select class="f-select" data-k="g" aria-label="GST rate">' + RATES.map(x => '<option value="' + x + '"' + (+r.g === x ? ' selected' : '') + '>' + x + '%</option>').join('') + '</select></td>' +
            '<td class="num" data-l="Amount" data-amt></td>' +
            '<td><button type="button" class="t-btn small" data-rm aria-label="Remove item ' + (i + 1) + '"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></td></tr>';
    }
    function draw() { tb.innerHTML = rows.map(rowHtml).join(''); calc(); }
    tb.addEventListener('input', e => {
        const tr = e.target.closest('tr'), k = e.target.dataset.k; if (!tr || !k) return;
        rows[+tr.dataset.i][k] = k === 'd' || k === 'h' ? e.target.value : num(e.target.value);
        calc(); form._sit.save();
    });
    tb.addEventListener('click', e => {
        const b = e.target.closest('[data-rm]'); if (!b) return;
        rows.splice(+b.closest('tr').dataset.i, 1); if (!rows.length) rows.push({ d: '', h: '', q: 1, r: 0, g: 18 });
        draw(); form._sit.save();
    });
    $('#bAdd').addEventListener('click', () => { rows.push({ d: '', h: '', q: 1, r: 0, g: rows[rows.length - 1].g }); draw(); tb.querySelector('tr:last-child input').focus(); form._sit.save(); });

    function totals() {
        const intra = form.elements.bSupply.value === 'intra';
        const lines = rows.map(r => ({ ...r, taxable: num(r.q) * num(r.r) }));
        const sub = lines.reduce((s, l) => s + l.taxable, 0);
        const disc = Math.min(sub, Math.max(0, num(form.elements.bDisc.value)));
        const k = sub ? (sub - disc) / sub : 1;             // discount spread across lines before tax
        const byRate = {};
        lines.forEach(l => { const t = l.taxable * k; byRate[l.g] = byRate[l.g] || { taxable: 0, tax: 0 }; byRate[l.g].taxable += t; byRate[l.g].tax += t * l.g / 100; });
        const tax = Object.values(byRate).reduce((s, x) => s + x.tax, 0);
        const raw = sub - disc + tax, total = form.elements.bRound.checked ? Math.round(raw) : raw;
        return { intra, lines, sub, disc, byRate, tax, raw, total, round: total - raw };
    }
    function calc() {
        const t = totals();
        tb.querySelectorAll('tr').forEach((tr, i) => { tr.querySelector('[data-amt]').textContent = inr(t.lines[i].taxable, 2); });
        const rateRows = Object.entries(t.byRate).filter(([, x]) => x.taxable).map(([g, x]) => t.intra ?
            '<tr><td>CGST ' + g / 2 + '% + SGST ' + g / 2 + '% on ' + inr(x.taxable, 2) + '</td><td class="num">' + inr(x.tax, 2) + '</td></tr>' :
            '<tr><td>IGST ' + g + '% on ' + inr(x.taxable, 2) + '</td><td class="num">' + inr(x.tax, 2) + '</td></tr>').join('');
        $('#bOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + inr(t.total, 2) + '</b><span>grand total</span></div><div class="t-stat"><b>' + inr(t.sub - t.disc, 2) + '</b><span>taxable value</span></div><div class="t-stat"><b>' + inr(t.tax, 2) + '</b><span>total GST</span></div></div>' +
            '<div class="t-table-wrap"><table class="t-table"><tbody><tr><td>Sub-total</td><td class="num">' + inr(t.sub, 2) + '</td></tr>' + (t.disc ? '<tr><td>Discount</td><td class="num">− ' + inr(t.disc, 2) + '</td></tr>' : '') + rateRows +
            (Math.abs(t.round) >= 0.005 ? '<tr><td>Round off</td><td class="num">' + (t.round > 0 ? '+ ' : '− ') + inr(Math.abs(t.round), 2) + '</td></tr>' : '') +
            '<tr class="best"><td><strong>Total</strong></td><td class="num"><strong>' + inr(t.total, 2) + '</strong></td></tr></tbody></table></div>' +
            '<p class="t-note">' + esc(words(t.total)) + '</p>';
    }
    form.addEventListener('input', e => { if (!e.target.closest('#bItems')) calc(); });

    $('#bPrint').addEventListener('click', () => {
        const t = totals(), f = form.elements, g = n => esc(f[n].value.trim()), br = s => esc(s.trim()).replace(/\n/g, '<br>');
        const d = f.bDate.value ? f.bDate.value.split('-').reverse().join('-') : '';
        const items = t.lines.filter(l => l.d || l.taxable).map((l, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(l.d) + '</td><td>' + esc(l.h) + '</td><td class="n">' + l.q + '</td><td class="n">' + inr(l.r, 2) + '</td><td class="n">' + l.g + '%</td><td class="n">' + inr(l.taxable, 2) + '</td></tr>').join('');
        const taxRows = Object.entries(t.byRate).filter(([, x]) => x.taxable).map(([gr, x]) => t.intra ?
            '<tr><td>CGST @ ' + gr / 2 + '%</td><td class="n">' + inr(x.tax / 2, 2) + '</td></tr><tr><td>SGST @ ' + gr / 2 + '%</td><td class="n">' + inr(x.tax / 2, 2) + '</td></tr>' :
            '<tr><td>IGST @ ' + gr + '%</td><td class="n">' + inr(x.tax, 2) + '</td></tr>').join('');
        const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + g('bType') + ' ' + g('bNo') + '</title><style>' +
            '@page{size:A4;margin:14mm}body{font-family:Arial,Helvetica,sans-serif;color:#111;font-size:11pt}h1{font-size:18pt;margin:0 0 4px;letter-spacing:.04em}' +
            '.top{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:12px}.muted{color:#555}' +
            '.two{display:flex;gap:24px;margin-bottom:14px}.two>div{flex:1}.lbl{font-size:9pt;text-transform:uppercase;color:#555;letter-spacing:.06em}' +
            'table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f1f1f1;font-size:9.5pt}.n{text-align:right;white-space:nowrap}' +
            '.sum{width:55%;margin-left:auto;margin-top:10px}.sum td{border:none;border-bottom:1px solid #ddd}.tot td{font-weight:bold;font-size:12.5pt;border-top:2px solid #111}' +
            '.words{margin-top:10px;font-style:italic}.notes{margin-top:16px;white-space:pre-wrap}.sign{margin-top:48px;text-align:right}' +
            '@media screen{body{max-width:820px;margin:16px auto;padding:0 12px}.pbtn{display:block;margin:0 0 14px auto;padding:10px 18px;font-size:12pt;border:0;border-radius:8px;background:#0066FF;color:#fff}}@media print{.pbtn{display:none}}@media screen and (max-width:600px){body{font-size:9.5pt}th,td{padding:4px 5px}.sum{width:100%}}' +
            '</style></head><body><button class="pbtn" onclick="window.print()">Print / Save as PDF</button><div class="top"><div><h1>' + g('bType').toUpperCase() + '</h1><div>No: <b>' + g('bNo') + '</b></div><div>Date: ' + d + '</div></div>' +
            '<div style="text-align:right"><b style="font-size:13pt">' + g('sName') + '</b><br>' + br(f.sAddr.value) + (f.sPhone.value ? '<br>' + g('sPhone') : '') + (f.sGst.value ? '<br>GSTIN: <b>' + g('sGst').toUpperCase() + '</b>' : '') + '</div></div>' +
            '<div class="two"><div><div class="lbl">Bill to</div><b>' + (g('cName') || '&nbsp;') + '</b><br>' + br(f.cAddr.value) + (f.cGst.value ? '<br>GSTIN: ' + g('cGst').toUpperCase() : '') + '</div>' +
            '<div><div class="lbl">Place of supply</div>' + (t.intra ? 'Within state (CGST + SGST)' : 'Inter-state (IGST)') + '</div></div>' +
            '<table><thead><tr><th>#</th><th>Description</th><th>HSN/SAC</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">GST</th><th class="n">Taxable value</th></tr></thead><tbody>' + items + '</tbody></table>' +
            '<table class="sum"><tbody><tr><td>Sub-total</td><td class="n">' + inr(t.sub, 2) + '</td></tr>' + (t.disc ? '<tr><td>Discount</td><td class="n">− ' + inr(t.disc, 2) + '</td></tr>' : '') + taxRows +
            (Math.abs(t.round) >= 0.005 ? '<tr><td>Round off</td><td class="n">' + (t.round > 0 ? '+' : '−') + ' ' + inr(Math.abs(t.round), 2) + '</td></tr>' : '') +
            '<tr class="tot"><td>Total</td><td class="n">' + inr(t.total, 2) + '</td></tr></tbody></table>' +
            '<div class="words">' + esc(words(t.total)) + '</div>' + (f.bNotes.value.trim() ? '<div class="notes"><b>Notes:</b> ' + g('bNotes') + '</div>' : '') +
            '<div class="sign">For ' + g('sName') + '<br><br><br>Authorised signatory</div>' +
            '<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>';
        const w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups for this site to print the bill.'); return; }
        w.document.write(html); w.document.close(); event('tool_print', { tool: 'gst-bill' });
    });
    $('#bNew').addEventListener('click', () => {
        rows = [{ d: '', h: '', q: 1, r: 0, g: 18 }];
        ['cName', 'cGst', 'cAddr', 'bNotes'].forEach(n => { form.elements[n].value = ''; });
        form.elements.bDisc.value = 0;
        const m = String(form.elements.bNo.value).match(/^(.*?)(\d+)$/);
        if (m) form.elements.bNo.value = m[1] + String(+m[2] + 1).padStart(m[2].length, '0');
        form.elements.bDate.value = new Date(Date.now() + 330 * 6e4).toISOString().slice(0, 10);
        draw(); form._sit.save();
    });

    form.elements.bDate.value = new Date(Date.now() + 330 * 6e4).toISOString().slice(0, 10);
    persist(form, 'gst-bill', () => rows, x => { if (Array.isArray(x) && x.length) rows = x; });
    if (form.dataset.shared) document.getElementById('tab-bill').click();
    draw();
})();
