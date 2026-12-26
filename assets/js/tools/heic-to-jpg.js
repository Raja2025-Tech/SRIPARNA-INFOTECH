(function () {
    'use strict';
    const { $, kb, esc, download, drop, zip, loadScript, baseName } = window.SIT;
    const list = $('#hcList'); if (!list) return;
    let outs = [];
    const msg = (t, c) => { const m = $('#hcMsg'); m.className = c || 't-note'; m.textContent = t; };
    $('#hcQ').addEventListener('input', e => { $('#hcQv').textContent = e.target.value; });
    drop($('#hcDrop'), async files => {
        const fmt = $('#hcFmt').value, q = +$('#hcQ').value / 100, ext = fmt === 'image/png' ? 'png' : 'jpg';
        msg('Loading the converter…'); await loadScript('/assets/vendor/heic2any.min.js');
        for (let i = 0; i < files.length; i++) {
            const f = files[i]; msg('Converting ' + (i + 1) + ' of ' + files.length + '…');
            try {
                let r = await window.heic2any({ blob: f, toType: fmt, quality: q, multiple: true });
                r = Array.isArray(r) ? r : [r];
                r.forEach((blob, k) => {
                    const name = baseName(f.name) + (r.length > 1 ? '-' + (k + 1) : '') + '.' + ext; outs.push({ name, blob });
                    const el = document.createElement('div'); el.className = 't-thumb';
                    el.innerHTML = '<img alt="" src="' + URL.createObjectURL(blob) + '"><b>' + esc(name) + '</b><span class="st">' + kb(f.size) + ' → ' + kb(blob.size) + '</span>';
                    const b = document.createElement('button'); b.type = 'button'; b.className = 't-btn'; b.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Save'; b.addEventListener('click', () => download(blob, name));
                    el.appendChild(b); list.appendChild(el);
                });
            } catch (e) { msg(f.name + ' could not be converted. Is it an HEIC/HEIF photo?', 't-warn'); }
        }
        $('#hcZip').disabled = !outs.length; msg(outs.length + ' converted. Photos also lose hidden location data.', 't-ok');
    });
    $('#hcZip').addEventListener('click', async () => outs.length && download(await zip(outs), 'converted-photos.zip'));
    $('#hcClear').addEventListener('click', () => { outs = []; list.innerHTML = ''; $('#hcZip').disabled = true; msg(''); });
})();
