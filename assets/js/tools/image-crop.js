(function () {
    'use strict';
    const { $, download, drop, loadImage, canvasBlob, baseName } = window.SIT;
    const { Cropper } = window.SIIMG;
    const cv = $('#crCanvas'); if (!cv) return;
    const crop = new Cropper(cv, () => info());
    let base = null, file = null, flipH = false, flipV = false, angle = 0, rot = 0;
    const P = { free: null, sq: [1, 1, 1080, 1080], dp: [1, 1, 500, 500], ig: [4, 5, 1080, 1350], story: [9, 16, 1080, 1920], yt: [16, 9, 1280, 720], fb: [205, 78, 820, 312], wa: [16, 9, 1920, 1080], a4: [210, 297, 2480, 3508], p43: [4, 3, 0, 0], p32: [3, 2, 0, 0] };
    drop($('#crDrop'), async files => { const f = files.find(x => /^image\//.test(x.type)); if (!f) return; file = f; const img = await loadImage(f); base = document.createElement('canvas'); base.width = img.naturalWidth; base.height = img.naturalHeight; base.getContext('2d').drawImage(img, 0, 0); flipH = flipV = false; angle = rot = 0; $('#crAngle').value = 0; $('#crWork').hidden = false; aspect(); rebuild(); });
    function rebuild() {
        if (!base) return;
        const r = rot % 2 ? [base.height, base.width] : [base.width, base.height], a = angle * Math.PI / 180;
        // straighten: zoom in so no empty corners show
        const k = Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) * Math.max(r[0] / r[1], r[1] / r[0]);
        const c = document.createElement('canvas'); c.width = r[0]; c.height = r[1]; const x = c.getContext('2d');
        x.translate(c.width / 2, c.height / 2); x.rotate(rot * Math.PI / 2 + a); x.scale((flipH ? -1 : 1) * (angle ? k : 1), (flipV ? -1 : 1) * (angle ? k : 1));
        x.imageSmoothingQuality = 'high'; x.drawImage(base, -base.width / 2, -base.height / 2);
        const z = crop.zoom, ox = crop.ox, oy = crop.oy; crop.src = c; crop.zoom = z; crop.ox = ox; crop.oy = oy; crop.draw(); info();
    }
    function aspect() {
        const p = P[$('#crPreset').value];
        $('#crFreeW').hidden = !!p;
        if (p) crop.setAspect(p[0], p[1]); else crop.setAspect(+$('#crRw').value || 1, +$('#crRh').value || 1);
        info();
    }
    function outSize() {
        const p = P[$('#crPreset').value]; if (p && p[2] && !$('#crFull').checked) return [p[2], p[3]];
        const s = crop.src, b = Math.max(cv.width / s.width, cv.height / s.height) * crop.zoom;
        return [Math.max(1, Math.round(cv.width / b)), Math.max(1, Math.round(cv.height / b))];
    }
    function info() { if (!crop.src) return; const [w, h] = outSize(); $('#crInfo').textContent = 'Output: ' + w + ' × ' + h + ' px'; }
    $('#crPreset').addEventListener('input', aspect); ['crRw', 'crRh'].forEach(i => $('#' + i).addEventListener('input', aspect));
    $('#crFull').addEventListener('input', info);
    $('#crZoom').addEventListener('input', e => { crop.setZoom(+e.target.value / 100); info(); });
    $('#crAngle').addEventListener('input', e => { angle = +e.target.value; $('#crAngleV').textContent = angle + '°'; rebuild(); });
    $('#crRot').addEventListener('click', () => { rot = (rot + 1) % 4; rebuild(); aspect(); });
    $('#crFlipH').addEventListener('click', () => { flipH = !flipH; rebuild(); });
    $('#crFlipV').addEventListener('click', () => { flipV = !flipV; rebuild(); });
    $('#crFit').addEventListener('click', () => { crop.fit = !crop.fit; crop.draw(); info(); });
    $('#crSave').addEventListener('click', async () => {
        if (!crop.src) return; const [w, h] = outSize(), type = $('#crFmt').value;
        const c = document.createElement('canvas'); c.width = w; c.height = h; crop.paint(c.getContext('2d'), w, h, $('#crBg').value);
        download(await canvasBlob(c, type, 0.92), baseName(file.name) + '-' + w + 'x' + h + (type === 'image/png' ? '.png' : '.jpg'));
    });
})();
