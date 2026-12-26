(function () {
    'use strict';
    const { $, download, drop, loadImage, canvasBlob, baseName } = window.SIT;
    const { auto, wall, cap } = window.SISEG;
    const view = $('#brView'); if (!view) return;
    let orig = null, res = null, file = null, bgImg = null, tool = 'move', undo = [];
    const msg = (t, c) => { const m = $('#brMsg'); m.className = c || 't-note'; m.textContent = t; };
    drop($('#brDrop'), async files => {
        const f = files.find(x => /^image\//.test(x.type)); if (!f) return msg('Please choose a photo.', 't-warn');
        try { orig = cap(await loadImage(f), 2000); } catch (e) { return msg(e.message, 't-warn'); }
        file = f; $('#brWork').hidden = false; await cutout();
    });
    async function cutout() {
        const m = $('#brMethod').value; msg(m === 'auto' ? 'Finding the person… (first time takes a few seconds)' : 'Removing the plain background…');
        try { res = m === 'auto' ? await auto(orig) : wall(orig, +$('#brTol').value); msg('Done. Use Erase or Restore to touch up the edges.', 't-ok'); }
        catch (e) { res = wall(orig, +$('#brTol').value); $('#brMethod').value = 'wall'; msg('Automatic cut-out is not available on this device, so the plain-wall method was used.', 't-warn'); }
        undo = []; paint();
    }
    $('#brMethod').addEventListener('change', () => orig && cutout());
    $('#brTol').addEventListener('change', () => orig && $('#brMethod').value === 'wall' && cutout());
    function compose(target, w, h) {
        const x = target.getContext('2d'), mode = $('#brBg').value; x.clearRect(0, 0, w, h);
        if (mode === 'color') { x.fillStyle = $('#brColor').value; x.fillRect(0, 0, w, h); }
        else if (mode === 'blur') { try { x.filter = 'blur(' + Math.round(w / 60) + 'px)'; } catch (e) {} x.drawImage(orig, 0, 0, w, h); x.filter = 'none'; }
        else if (mode === 'image' && bgImg) { const s = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight); x.drawImage(bgImg, (w - bgImg.naturalWidth * s) / 2, (h - bgImg.naturalHeight * s) / 2, bgImg.naturalWidth * s, bgImg.naturalHeight * s); }
        if ($('#brShadow').checked && mode !== 'none') { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = w / 40; x.shadowOffsetY = w / 120; }
        x.drawImage(res, 0, 0, w, h); x.shadowColor = 'transparent';
    }
    function paint() { if (!res) return; view.width = res.width; view.height = res.height; compose(view, res.width, res.height); }
    ['brBg', 'brColor', 'brShadow'].forEach(id => $('#' + id).addEventListener('input', () => { $('#brColorW').hidden = $('#brBg').value !== 'color'; $('#brImgW').hidden = $('#brBg').value !== 'image'; paint(); }));
    $('#brBgImg').addEventListener('change', async e => { const f = e.target.files[0]; if (f) { try { bgImg = await loadImage(f); paint(); } catch (er) { msg(er.message, 't-warn'); } } });
    document.querySelectorAll('[name="brTool"]').forEach(r => r.addEventListener('change', () => { tool = r.value; view.style.cursor = tool === 'move' ? 'default' : 'crosshair'; view.style.touchAction = tool === 'move' ? 'auto' : 'none'; }));
    // brush
    let down = false;
    const pos = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height]; };
    function dab(e) {
        const [x, y] = pos(e), rad = +$('#brSize').value / 100 * res.width * 0.08 + 2, c = res.getContext('2d');
        c.save(); c.beginPath(); c.arc(x, y, rad, 0, 7); c.clip();
        if (tool === 'erase') c.clearRect(x - rad, y - rad, rad * 2, rad * 2); else c.drawImage(orig, 0, 0);
        c.restore(); paint();
    }
    view.style.touchAction = 'auto'; // the page can scroll until a brush is chosen
    view.addEventListener('pointerdown', e => { if (tool === 'move' || !res) return; down = true; view.setPointerCapture(e.pointerId); const s = document.createElement('canvas'); s.width = res.width; s.height = res.height; s.getContext('2d').drawImage(res, 0, 0); undo.push(s); if (undo.length > 15) undo.shift(); dab(e); });
    view.addEventListener('pointermove', e => { if (down) dab(e); });
    view.addEventListener('pointerup', () => { down = false; });
    view.addEventListener('pointercancel', () => { down = false; });
    $('#brUndo').addEventListener('click', () => { const s = undo.pop(); if (s) { res = s; paint(); } });
    $('#brSave').addEventListener('click', async () => {
        if (!res) return; const mode = $('#brBg').value, c = document.createElement('canvas'); c.width = res.width; c.height = res.height; compose(c, c.width, c.height);
        if ($('#brTrim').checked && mode === 'none') { const t = window.SISIGN ? window.SISIGN.trim(c, 6) : null; if (t) return download(await canvasBlob(t, 'image/png'), baseName(file.name) + '-no-bg.png'); }
        const png = mode === 'none'; download(await canvasBlob(c, png ? 'image/png' : 'image/jpeg', 0.93), baseName(file.name) + (png ? '-no-bg.png' : '-new-bg.jpg'));
    });
})();
