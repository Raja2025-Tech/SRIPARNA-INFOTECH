/* Document Scanner: drag 4 corners, perspective-correct with a homography,
   clean up (colour boost, grey, black and white with adaptive threshold),
   collect pages and save as JPG or a multi-page PDF. */
(function () {
    'use strict';
    const { $, download, drop, loadImage, canvasBlob, pdflib, esc } = window.SIT;
    const stage = $('#dsStage'); if (!stage) return;
    let src = null, pts = null, pages = [], last = null;
    const view = $('#dsView'), vx = view.getContext('2d');
    const msg = (t, c) => { const m = $('#dsMsg'); m.className = c || 't-note'; m.textContent = t; };
    function capImg(img, max) { const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h)); const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; }
    drop($('#dsDrop'), async files => { const f = files.find(x => /^image\//.test(x.type) || /\.hei[cf]$/i.test(x.name)); if (!f) return; try { src = capImg(await loadImage(f), 2600); } catch (e) { return msg(e.message, 't-warn'); } pts = guess(); $('#dsWork').hidden = false; drawView(); process(); });
    /* Guess the page: the bright region's bounding box, shrunk slightly. */
    function guess() {
        const s = 200, k = s / Math.max(src.width, src.height), w = Math.round(src.width * k), h = Math.round(src.height * k);
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2]; const avg = sum / (w * h);
        let tl = [w, h, 1e9], tr = [0, h, -1e9], bl = [w, 0, -1e9], br = [0, 0, -1e9];
        for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) { const i = (y * w + xx) * 4; if (d[i] + d[i + 1] + d[i + 2] < avg * 1.08) continue;
            if (xx + y < tl[2]) tl = [xx, y, xx + y]; if (xx - y > tr[2]) tr = [xx, y, xx - y]; if (y - xx > bl[2]) bl = [xx, y, y - xx]; if (xx + y > br[2]) br = [xx, y, xx + y]; }
        const ok = br[2] - tl[2] > (w + h) * 0.4;
        const P = ok ? [tl, tr, br, bl].map(p => [p[0] / k, p[1] / k]) : [[0.08, 0.08], [0.92, 0.08], [0.92, 0.92], [0.08, 0.92]].map(p => [p[0] * src.width, p[1] * src.height]);
        return P;
    }
    function drawView() {
        const W = Math.min(stage.clientWidth || 600, 640), k = W / src.width; view.width = W; view.height = Math.round(src.height * k);
        vx.drawImage(src, 0, 0, view.width, view.height); vx.fillStyle = 'rgba(0,102,255,.15)'; vx.strokeStyle = '#0066ff'; vx.lineWidth = 2;
        vx.beginPath(); pts.forEach((p, i) => (i ? vx.lineTo : vx.moveTo).call(vx, p[0] * k, p[1] * k)); vx.closePath(); vx.fill(); vx.stroke();
        pts.forEach(p => { vx.beginPath(); vx.arc(p[0] * k, p[1] * k, 11, 0, 7); vx.fillStyle = '#fff'; vx.fill(); vx.stroke(); });
    }
    let drag = -1; view.style.touchAction = 'none';
    const at = e => { const r = view.getBoundingClientRect(), k = src.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
    view.addEventListener('pointerdown', e => { if (!src) return; const p = at(e), tol = src.width / view.getBoundingClientRect().width * 30; drag = pts.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < tol); if (drag >= 0) view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', e => { if (drag < 0) return; const p = at(e); pts[drag] = [Math.max(0, Math.min(src.width, p[0])), Math.max(0, Math.min(src.height, p[1]))]; drawView(); });
    view.addEventListener('pointerup', () => { if (drag >= 0) { drag = -1; process(); } });
    view.addEventListener('pointercancel', () => { if (drag >= 0) { drag = -1; process(); } });
    $('#dsReset').addEventListener('click', () => { pts = [[0, 0], [src.width, 0], [src.width, src.height], [0, src.height]]; drawView(); process(); });
    $('#dsAuto').addEventListener('click', () => { pts = guess(); drawView(); process(); });
    // homography mapping output (u,v) -> source (x,y)
    function homography(dst, srcP) {
        const A = [], b = [];
        for (let i = 0; i < 4; i++) { const [u, v] = dst[i], [x, y] = srcP[i]; A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x); A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y); }
        for (let c = 0; c < 8; c++) { let m = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r; [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]];
            for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
        return b.map((v, i) => v / A[i][i]);
    }
    function warp() {
        const d = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]);
        let w = Math.max(d(pts[0], pts[1]), d(pts[3], pts[2])), h = Math.max(d(pts[0], pts[3]), d(pts[1], pts[2]));
        const r = $('#dsRatio').value; if (r === 'a4') h = w * 297 / 210; else if (r === 'id') h = w * 54 / 85.6;
        const k = Math.min(1, 2200 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
        const H = homography([[0, 0], [w, 0], [w, h], [0, h]], pts);
        const sd = src.getContext('2d').getImageData(0, 0, src.width, src.height).data, SW = src.width, SH = src.height;
        const out = document.createElement('canvas'); out.width = w; out.height = h; const ox = out.getContext('2d'), od = ox.createImageData(w, h), o = od.data;
        for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
            const z = H[6] * u + H[7] * v + 1, x = (H[0] * u + H[1] * v + H[2]) / z, y = (H[3] * u + H[4] * v + H[5]) / z;
            const x0 = Math.max(0, Math.min(SW - 2, x | 0)), y0 = Math.max(0, Math.min(SH - 2, y | 0)), fx = x - x0, fy = y - y0, i = (y0 * SW + x0) * 4, j = (v * w + u) * 4;
            for (let c = 0; c < 3; c++) o[j + c] = (sd[i + c] * (1 - fx) + sd[i + 4 + c] * fx) * (1 - fy) + (sd[i + SW * 4 + c] * (1 - fx) + sd[i + SW * 4 + 4 + c] * fx) * fy;
            o[j + 3] = 255;
        }
        ox.putImageData(od, 0, 0); return out;
    }
    function filter(c) {
        const mode = $('#dsFilter').value; if (mode === 'none') return c;
        const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data, W = c.width, H = c.height;
        if (mode === 'color') { // stretch levels per channel to whiten paper
            const lo = [255, 255, 255], hi = [0, 0, 0]; for (let i = 0; i < a.length; i += 16) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[i + k]); hi[k] = Math.max(hi[k], a[i + k]); }
            for (let i = 0; i < a.length; i += 4) for (let k = 0; k < 3; k++) a[i + k] = Math.min(255, (a[i + k] - lo[k]) * 255 / Math.max(1, hi[k] * 0.92 - lo[k]));
        } else {
            const g = new Float32Array(W * H); for (let i = 0; i < W * H; i++) g[i] = a[i * 4] * .299 + a[i * 4 + 1] * .587 + a[i * 4 + 2] * .114;
            if (mode === 'gray') { let mx = 0; for (let i = 0; i < g.length; i += 7) mx = Math.max(mx, g[i]); for (let i = 0; i < g.length; i++) { const v = Math.min(255, g[i] * 255 / (mx * 0.93)); a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = v; } }
            else { // adaptive threshold with an integral image
                const I = new Float64Array((W + 1) * (H + 1)); for (let y = 1; y <= H; y++) { let s = 0; for (let xx = 1; xx <= W; xx++) { s += g[(y - 1) * W + xx - 1]; I[y * (W + 1) + xx] = I[(y - 1) * (W + 1) + xx] + s; } }
                const R = Math.max(8, Math.round(W / 40)), T = 0.86 + +$('#dsStr').value / 1000;
                for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const x0 = Math.max(0, xx - R), x1 = Math.min(W, xx + R), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R);
                    const sum = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0], m = sum / ((x1 - x0) * (y1 - y0)); const v = g[y * W + xx] < m * T ? 0 : 255; const i = (y * W + xx) * 4; a[i] = a[i + 1] = a[i + 2] = v; }
            }
        }
        x.putImageData(d, 0, 0); return c;
    }
    let t = null;
    function process() { clearTimeout(t); t = setTimeout(() => { msg('Straightening…'); setTimeout(() => { last = filter(warp()); const p = $('#dsOut'); p.width = last.width; p.height = last.height; p.getContext('2d').drawImage(last, 0, 0); msg(last.width + ' × ' + last.height + ' px'); }, 20); }, 120); }
    ['dsFilter', 'dsRatio', 'dsStr'].forEach(id => $('#' + id).addEventListener('change', process));
    $('#dsSave').addEventListener('click', async () => last && download(await canvasBlob(last, 'image/jpeg', 0.9), 'scan.jpg'));
    $('#dsAdd').addEventListener('click', async () => {
        if (!last) return; const blob = await canvasBlob(last, 'image/jpeg', 0.88); pages.push({ blob, w: last.width, h: last.height });
        $('#dsPages').innerHTML = pages.map((p, i) => '<div class="t-thumb"><img alt="Page ' + (i + 1) + '" src="' + esc(URL.createObjectURL(p.blob)) + '"><b>Page ' + (i + 1) + '</b></div>').join('');
        $('#dsPdf').disabled = false; msg('Added as page ' + pages.length + '. Choose the next photo to add more pages.', 't-ok');
    });
    $('#dsPdf').addEventListener('click', async () => {
        const L = await pdflib(), pdf = await L.PDFDocument.create();
        for (const p of pages) { const img = await pdf.embedJpg(new Uint8Array(await p.blob.arrayBuffer())); const A4w = 595.28, h = A4w * p.h / p.w; const pg = pdf.addPage([A4w, h]); pg.drawImage(img, { x: 0, y: 0, width: A4w, height: h }); }
        download(new Blob([await pdf.save()], { type: 'application/pdf' }), 'scanned-document.pdf');
    });
})();
