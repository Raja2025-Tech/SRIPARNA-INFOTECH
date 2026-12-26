/* Exam Photo & Signature Maker: reads the size rule from pasted notice
   text, crops, cleans signatures, stamps name/date, and saves a file inside
   the KB range. Also prints passport-photo sheets. */
(function () {
    'use strict';
    const { $, num, kb, esc, download, drop, loadImage, event } = window.SIT;
    const { encodeToRange, cleanSignature, Cropper } = window.SIIMG;
    if (!$('#epCanvas')) return;

    const el = id => document.getElementById(id);
    const crop = new Cropper(el('epCanvas'), () => stale());
    const guide = () => { el('epGuide').hidden = !(kind() === 'photo' && el('epShowGuide').checked && crop.src && !el('epStamp').checked); };
    let fileName = 'photo', result = null;

    // Verified preset: IBPS-style bank recruitment notices (e.g. Punjab & Sind Bank, 2024).
    const PRESETS = {
        bank: {
            photo: { w: 200, h: 230, unit: 'px', min: 20, max: 50 },
            signature: { w: 140, h: 60, unit: 'px', min: 10, max: 20 },
            thumb: { w: 240, h: 240, unit: 'px', min: 20, max: 50 },
            declaration: { w: 800, h: 400, unit: 'px', min: 50, max: 100 }
        },
        passport: { photo: { w: 3.5, h: 4.5, unit: 'cm', min: 20, max: 100 } },
        stamp: { photo: { w: 2, h: 2.5, unit: 'cm', min: 10, max: 50 } }
    };
    const DEFAULT_ASPECT = { photo: [200, 230], signature: [140, 60], thumb: [240, 240], declaration: [800, 400] };
    const kind = () => document.querySelector('input[name="kind"]:checked').value;

    function setSpec(s, msg) {
        el('epW').value = s.w; el('epH').value = s.h; el('epUnit').value = s.unit || 'px';
        if (s.min !== undefined) el('epMin').value = s.min;
        if (s.max !== undefined) el('epMax').value = s.max;
        if (s.fmt) el('epFmt').value = s.fmt;
        if (s.dpi) el('epDpi').value = s.dpi;
        el('epDpiWrap').hidden = el('epUnit').value === 'px';
        el('epRuleMsg').innerHTML = msg || '';
        aspect(); stale();
    }

    /* ---------- notice text parser ---------- */
    const KEYS = { photo: /photo(graph)?|passport size/i, signature: /signature|sign\b/i, thumb: /thumb/i, declaration: /declaration/i };
    function section(text, k) {
        // Cut the text into pieces at each keyword and keep the piece for this kind.
        const marks = [];
        Object.entries(KEYS).forEach(([name, re]) => {
            const g = new RegExp(re.source, 'gi'); let m;
            while ((m = g.exec(text))) marks.push({ name, i: m.index });
        });
        marks.sort((a, b) => a.i - b.i);
        const mine = marks.filter(m => m.name === k);
        if (!mine.length || marks.length < 2) return text;
        const start = mine[0].i;
        const next = marks.find(m => m.i > start && m.name !== k);
        return text.slice(start, next ? next.i : undefined);
    }
    function parse(raw, k) {
        const text = section(raw.replace(/[×✕]/g, 'x').replace(/\s+/g, ' '), k);
        const out = {}; let m;
        const n = '(\\d+(?:\\.\\d+)?)';
        if ((m = text.match(new RegExp(n + '\\s*(?:kb|k\\.b\\.)?\\s*(?:to|-|–|and|upto|up to)\\s*' + n + '\\s*kb', 'i')))) { out.min = +m[1]; out.max = +m[2]; }
        else {
            if ((m = text.match(new RegExp('(?:not more than|maximum|max\\.?|less than|upto|up to|below|within|should not exceed|not exceed(?:ing)?)\\s*(?:of\\s*)?' + n + '\\s*kb', 'i')))) out.max = +m[1];
            if ((m = text.match(new RegExp('(?:not less than|minimum|min\\.?|(?<!not )more than|at least|(?<!not )above)\\s*(?:of\\s*)?' + n + '\\s*kb', 'i')))) out.min = +m[1];
            if (!out.max && (m = text.match(new RegExp(n + '\\s*kb', 'i')))) out.max = +m[1];
        }
        if (out.min !== undefined && out.min === out.max) delete out.min;
        if ((m = text.match(new RegExp(n + '\\s*mb', 'i'))) && !out.max) out.max = +m[1] * 1024;
        if ((m = text.match(/(\d{2,4})\s*(?:px|pixels?)?\s*(?:x|\*|by)\s*(\d{2,4})\s*(?:px|pixels?)/i)) || (m = text.match(/(\d{2,4})\s*(?:x|\*)\s*(\d{2,4})/))) { out.a = +m[1]; out.b = +m[2]; out.unit = 'px'; }
        else {
            const w = text.match(/width\D{0,20}(\d{2,4})\s*(?:px|pixels?)/i), h = text.match(/height\D{0,20}(\d{2,4})\s*(?:px|pixels?)/i);
            if (w && h) { out.w = +w[1]; out.h = +h[1]; out.unit = 'px'; }
            else if ((m = text.match(new RegExp(n + '\\s*(cm|mm)?\\s*(?:\\([a-z ]+\\))?\\s*(?:x|\\*|by)\\s*' + n + '\\s*(cm|mm)', 'i')))) { out.a = +m[1]; out.b = +m[3]; out.unit = m[4].toLowerCase(); }
        }
        if ((m = text.match(/(\d{2,3})\s*dpi/i))) out.dpi = +m[1];
        if (/\bpng\b/i.test(text) && !/jpe?g/i.test(text)) out.fmt = 'image/png';
        else if (/jpe?g/i.test(text)) out.fmt = 'image/jpeg';
        // "a x b": decide which is width. Notices write both "width x height"
        // and "4.5 cm x 3.5 cm" (height first) for photos; photos are taller
        // than wide, signatures/declarations wider than tall.
        if (out.a) {
            const tall = k === 'photo';
            const big = Math.max(out.a, out.b), small = Math.min(out.a, out.b);
            if (k === 'thumb') { out.w = out.a; out.h = out.b; }
            else if (out.unit === 'px' && /width/i.test(text.slice(0, 60))) { out.w = out.a; out.h = out.b; }
            else { out.w = tall ? small : big; out.h = tall ? big : small; }
        }
        return out;
    }
    el('epRead').addEventListener('click', () => {
        const t = el('epRule').value.trim(), k = kind();
        if (!t) { el('epRuleMsg').textContent = 'Paste the line about photo or signature size from your notice first.'; return; }
        const r = parse(t, k);
        const found = [];
        const spec = { w: num(el('epW').value), h: num(el('epH').value), unit: el('epUnit').value };
        if (r.w) { spec.w = r.w; spec.h = r.h; spec.unit = r.unit; found.push(r.w + ' × ' + r.h + ' ' + (r.unit === 'px' ? 'pixels' : r.unit)); }
        if (r.min !== undefined) { spec.min = r.min; found.push('min ' + r.min + ' KB'); } else spec.min = 0;
        if (r.max !== undefined) { spec.max = r.max; found.push('max ' + r.max + ' KB'); }
        if (r.fmt) { spec.fmt = r.fmt; found.push(r.fmt === 'image/png' ? 'PNG' : 'JPG'); }
        if (r.dpi) { spec.dpi = r.dpi; found.push(r.dpi + ' DPI'); }
        event('tool_rule_parsed', { found: found.length });
        setSpec(spec, found.length ? '<span class="t-badge amb"><i class="fa-solid fa-check" aria-hidden="true"></i> Found</span> ' + esc(found.join(' · ')) + ' — check these against your notice.' :
            'Could not find sizes in that text. Enter them in the boxes below.');
    });
    el('epPreset').addEventListener('change', e => {
        const p = PRESETS[e.target.value]; if (!p) return;
        const k = kind(); const s = p[k] || p.photo;
        if (!p[k]) document.getElementById('k-photo').checked = true;
        setSpec(Object.assign({ fmt: 'image/jpeg', dpi: 200 }, s), e.target.value === 'bank' ? 'Bank exam sizes as in recent IBPS-style notices. Always check your own notice.' : 'Physical size; pixels are worked out at the DPI shown.');
        e.target.value = '';
    });

    /* ---------- output size ---------- */
    function dims() {
        const unit = el('epUnit').value, dpi = Math.max(72, num(el('epDpi').value, 200));
        let w = num(el('epW').value, 200), h = num(el('epH').value, 230);
        if (unit === 'cm') { w = w / 2.54 * dpi; h = h / 2.54 * dpi; }
        if (unit === 'mm') { w = w / 25.4 * dpi; h = h / 25.4 * dpi; }
        return { w: Math.max(20, Math.min(4000, Math.round(w))), h: Math.max(20, Math.min(4000, Math.round(h))) };
    }
    function aspect() { const d = dims(); crop.setAspect(d.w, d.h); }
    function stale() { result = null; el('epDl').disabled = true; el('epMake').disabled = !crop.src; if (typeof guide === 'function') guide(); applyFilter(); }
    function applyFilter() { const b = +el('epBri').value, c = +el('epCon').value; el('epBriV').textContent = b; el('epConV').textContent = c; el('epCanvas').style.filter = 'brightness(' + (100 + b) + '%) contrast(' + (100 + c) + '%)'; }
    /* tone: brightness/contrast, and optional background brightening that
       lifts light, low-saturation pixels (walls) toward white. */
    function tone(canvas) {
        const b = +el('epBri').value, c = +el('epCon').value, white = el('epWhite').checked;
        if (!b && !c && !white) return;
        const x = canvas.getContext('2d'), im = x.getImageData(0, 0, canvas.width, canvas.height), d = im.data;
        const cf = (100 + c) / 100, bf = b * 2.55;
        for (let i = 0; i < d.length; i += 4) {
            for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, (d[i + k] - 128) * cf + 128 + bf));
            if (white) {
                const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), l = (mx + mn) / 2, sat = mx - mn;
                if (l > 150 && sat < 40) { const t = Math.min(1, (l - 150) / 60) * (1 - sat / 40); for (let k = 0; k < 3; k++) d[i + k] = d[i + k] + (255 - d[i + k]) * t; }
            }
        }
        x.putImageData(im, 0, 0);
    }
    /* Find the ink's bounding box on the source and zoom/centre the crop to it. */
    function autoTrim() {
        const src = crop.src; if (!src) return;
        const k = Math.min(1, 600 / Math.max(src.width, src.height)), w = Math.round(src.width * k), h = Math.round(src.height * k);
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data, L = new Uint8Array(w * h); const hist = new Uint32Array(256);
        for (let i = 0, j = 0; i < d.length; i += 4, j++) { L[j] = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; hist[L[j]]++; }
        let acc = 0, paper = 255; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > w * h * 0.6) { paper = v; break; } }
        const thr = paper - Math.max(40, paper * 0.25);
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (L[yy * w + xx] < thr) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        if (x1 < 0) return false;
        const pad = 0.08, bw = (x1 - x0) * (1 + pad * 2), bh = (y1 - y0) * (1 + pad * 2), cx = (x0 + x1) / 2 / k, cy = (y0 + y1) / 2 / k;
        const W = crop.c.width, H = crop.c.height, iw = src.width, ih = src.height;
        crop.fit = false;
        const base = Math.max(W / iw, H / ih), need = Math.min(W / (bw / k), H / (bh / k));
        crop.zoom = Math.max(0.2, need / base);
        const s2 = base * crop.zoom;
        crop.ox = (iw / 2 - cx) * s2 / W; crop.oy = (ih / 2 - cy) * s2 / H;
        el('epZoom').value = Math.min(4, crop.zoom); crop.draw(); return true;
    }

    ['epW', 'epH', 'epUnit', 'epDpi'].forEach(id => el(id).addEventListener('input', () => { el('epDpiWrap').hidden = el('epUnit').value === 'px'; aspect(); stale(); }));
    ['epMin', 'epMax', 'epFmt', 'epClean', 'epName', 'epDate', 'epWhite', 'epBri', 'epCon', 'epShowGuide'].forEach(id => el(id).addEventListener('input', stale));
    el('epTrim').addEventListener('change', () => { if (el('epTrim').checked && !autoTrim()) el('epOut').innerHTML = '<p class="t-warn">Could not find the signature. Crop it by hand.</p>'; stale(); });
    el('epStamp').addEventListener('change', () => { el('epStampFields').hidden = !el('epStamp').checked; stale(); });
    document.querySelectorAll('input[name="kind"]').forEach(r => r.addEventListener('change', () => {
        const k = kind(), a = DEFAULT_ASPECT[k];
        el('epClean').checked = k === 'signature' || k === 'declaration';
        el('epTrim').checked = k === 'signature';
        setSpec(Object.assign({ unit: 'px' }, PRESETS.bank[k] || { w: a[0], h: a[1] }));
    }));
    el('epZoom').addEventListener('input', e => { crop.setZoom(+e.target.value); stale(); });
    el('epRotate').addEventListener('click', () => { crop.rotate(); stale(); });
    el('epFit').addEventListener('click', () => { crop.fit = !crop.fit; crop.ox = crop.oy = 0; crop.draw(); stale(); });
    if (!el('epDate').value) el('epDate').value = new Date().toISOString().slice(0, 10);

    drop(el('epDrop'), async files => {
        try {
            const img = await loadImage(files[0]);
            fileName = files[0].name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_').slice(0, 40) || 'photo';
            crop.load(img); el('epZoom').value = 1;
            if (el('epTrim').checked) autoTrim();
            stale();
            if (window.innerWidth < 860) el('epCanvas').scrollIntoView({ behavior: 'smooth', block: 'center' });
            el('epOut').innerHTML = '';
        } catch (e) { el('epOut').innerHTML = '<p class="t-err">' + esc(e.message) + '</p>'; }
    });

    async function make() {
        if (!crop.src) return;
        const { w, h } = dims();
        let canvas;
        if (el('epStamp').checked) {
            const strip = Math.max(18, Math.round(h * 0.16));
            canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
            const x = canvas.getContext('2d');
            x.drawImage(crop.render(w, h - strip), 0, 0);
            x.fillStyle = '#ffffff'; x.fillRect(0, h - strip, w, strip);
            const name = el('epName').value.trim().toUpperCase();
            const dv = el('epDate').value; const date = dv ? dv.split('-').reverse().join('-') : '';
            x.fillStyle = '#000000'; x.textAlign = 'center'; x.textBaseline = 'middle';
            const lines = [name, date].filter(Boolean);
            const fs = Math.max(8, Math.floor(strip / (lines.length + 0.6)));
            lines.forEach((t, i) => {
                let size = fs; x.font = '600 ' + size + 'px Arial, sans-serif';
                while (x.measureText(t).width > w - 6 && size > 7) { size--; x.font = '600 ' + size + 'px Arial, sans-serif'; }
                x.fillText(t, w / 2, h - strip + strip * (i + 1) / (lines.length + 1));
            });
        } else canvas = crop.render(w, h);
        tone(canvas);
        if (el('epClean').checked) cleanSignature(canvas);
        const fmt = el('epFmt').value;
        const minB = Math.max(0, num(el('epMin').value)) * 1024, maxB = Math.max(1, num(el('epMax').value, 50)) * 1024;
        el('epOut').innerHTML = '<p class="t-note">Working…</p>';
        const r = await encodeToRange(canvas, fmt, minB, maxB);
        result = { blob: r.blob, name: fileName + '_' + w + 'x' + h + (fmt === 'image/png' ? '.png' : '.jpg') };
        const ok = r.blob.size <= maxB && r.blob.size >= minB;
        const tick = (good, t) => '<li><i class="' + (good ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark') + '" aria-hidden="true"></i><span>' + t + '</span></li>';
        const checks = '<ul class="t-list">' + tick(true, 'Size: ' + w + ' × ' + h + ' pixels') + tick(ok, 'File: ' + kb(r.blob.size) + (minB ? ' (needs ' + Math.round(minB / 1024) + '–' : ' (needs up to ') + Math.round(maxB / 1024) + ' KB)') + tick(true, 'Format: ' + (fmt === 'image/png' ? 'PNG' : 'JPG / JPEG')) + (kind() === 'signature' ? tick(el('epClean').checked, el('epClean').checked ? 'Signature cleaned: white paper, dark ink' : 'Tip: turn on "Clean up signature" for a sharper result') : '') + '</ul>';
        el('epOut').innerHTML = '<div class="t-stats">' +
            '<div class="t-stat ' + (ok ? 'hl' : '') + '"><b>' + kb(r.blob.size) + '</b><span>file size (' + (minB ? Math.round(minB / 1024) + '–' : 'up to ') + Math.round(maxB / 1024) + ' KB asked)</span></div>' +
            '<div class="t-stat"><b>' + w + ' × ' + h + '</b><span>pixels</span></div></div>' + checks +
            (ok ? '<p class="t-ok"><i class="fa-solid fa-check" aria-hidden="true"></i> Matches the rule. Download and upload it to your form.</p>' :
                r.tooBig ? '<p class="t-warn">Even at the lowest quality this is above the limit. Use smaller pixel dimensions or check the rule.</p>' :
                fmt === 'image/png' ? '<p class="t-warn">PNG size cannot be adjusted by quality. Choose JPG unless the form asks for PNG.</p>' :
                '<p class="t-warn">Could not reach the exact range. Check the KB values from your notice.</p>') +
            (r.padded ? '<p class="t-note">The picture was very small, so the file was padded with blank data to reach the minimum KB. The picture itself is unchanged.</p>' : '');
        el('epDl').disabled = false;
        event('tool_made', { tool: 'exam-photo', kind: kind() });
    }
    el('epMake').addEventListener('click', make);
    el('epDl').addEventListener('click', () => { if (result) download(result.blob, result.name); });

    /* ---------- passport photo print sheet ---------- */
    function sheetInfo() {
        const [pw, ph] = el('shSize').value.split('x').map(v => +v / 10);       // cm
        const paper = el('shPaper').value === 'a4' ? [21, 29.7] : [10.16, 15.24];
        const m = 0.6, g = 0.3;
        const cols = Math.floor((paper[0] - 2 * m + g) / (pw + g)), rows = Math.floor((paper[1] - 2 * m + g) / (ph + g));
        return { pw, ph, paper, cols, rows, count: cols * rows };
    }
    const showInfo = () => { const s = sheetInfo(); el('shInfo').textContent = s.count + ' photos per sheet (' + s.cols + ' × ' + s.rows + '). Print at 100% / "Actual size", not "Fit to page".'; };
    ['shSize', 'shPaper'].forEach(id => el(id).addEventListener('input', showInfo)); showInfo();
    document.querySelector('[role="tablist"]').addEventListener('tabchange', e => {
        if (e.detail.id === 'tab-sheet') { const [a, b] = el('shSize').value.split('x').map(Number); crop.setAspect(a, b); }
        else aspect();
    });
    el('shSize').addEventListener('input', () => { const [a, b] = el('shSize').value.split('x').map(Number); crop.setAspect(a, b); });
    el('shPrint').addEventListener('click', () => {
        if (!crop.src) { el('shInfo').textContent = 'Choose a photo first.'; return; }
        const s = sheetInfo();
        const px = Math.round(s.pw / 2.54 * 300), py = Math.round(s.ph / 2.54 * 300);
        const url = crop.render(px, py).toDataURL('image/jpeg', 0.95);
        const border = el('shBorder').checked ? 'outline:0.2mm solid #999;' : '';
        const cells = Array.from({ length: s.count }, () => '<img src="' + url + '" alt="">').join('');
        const w = window.open('', '_blank');
        if (!w) { el('shInfo').textContent = 'Allow pop-ups for this site to print the sheet.'; return; }
        w.document.write('<!DOCTYPE html><html><head><title>Photo sheet</title><style>@page{size:' + s.paper[0] + 'cm ' + s.paper[1] + 'cm;margin:0}body{margin:0}.g{display:grid;grid-template-columns:repeat(' + s.cols + ',' + s.pw + 'cm);gap:0.3cm;padding:0.6cm}img{width:' + s.pw + 'cm;height:' + s.ph + 'cm;display:block;' + border + '}</style></head><body><div class="g">' + cells + '</div><script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>');
        w.document.close();
        event('tool_print', { tool: 'passport-sheet' });
    });

    aspect(); crop.draw(); guide();
})();
