(function () {
    'use strict';
    const { $, num, inr, persist, val, copy } = window.SIT;
    const form = $('#gstForm'); if (!form) return;
    let text = '';
    function run() {
        const mode = val(form, 'mode'), custom = val(form, 'custom');
        const rate = custom !== '' && custom !== undefined && !isNaN(parseFloat(custom)) ? num(custom) : num(val(form, 'rate'));
        const qty = Math.max(1, num(val(form, 'qty'), 1)), amt = Math.max(0, num(val(form, 'amt'))) * qty;
        $('#amtLbl').textContent = mode === 'add' ? 'Price before GST (₹)' : 'Price including GST (₹)';
        const base = mode === 'add' ? amt : amt / (1 + rate / 100);
        const tax = base * rate / 100, total = base + tax, intra = val(form, 'supply') === 'intra';
        const rows = [['Base price' + (qty > 1 ? ' (× ' + qty + ')' : ''), base]];
        if (intra) { rows.push(['CGST @ ' + rate / 2 + '%', tax / 2], ['SGST @ ' + rate / 2 + '%', tax / 2]); } else rows.push(['IGST @ ' + rate + '%', tax]);
        rows.push(['Total GST', tax], ['Total amount', total]);
        $('#gstOut').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + inr(total, 2) + '</b><span>total with GST</span></div><div class="t-stat"><b>' + inr(base, 2) + '</b><span>price without GST</span></div><div class="t-stat"><b>' + inr(tax, 2) + '</b><span>GST @ ' + rate + '%</span></div></div>' +
            '<div class="t-table-wrap"><table class="t-table"><tbody>' + rows.map((r, i) => '<tr' + (i === rows.length - 1 ? ' class="best"' : '') + '><td>' + r[0] + '</td><td class="num">' + inr(r[1], 2) + '</td></tr>').join('') + '</tbody></table></div>';
        text = rows.map(r => r[0] + ': ' + inr(r[1], 2)).join('\n');
    }
    persist(form, 'gst');
    form.addEventListener('input', e => { if (e.target.name === 'rate') form.elements.custom.value = ''; run(); });
    $('#gstCopy').addEventListener('click', e => copy(text, e.currentTarget));
    run();
})();
