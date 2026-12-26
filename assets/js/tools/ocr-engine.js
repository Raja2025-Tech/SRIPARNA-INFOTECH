/* OCR engine (Tesseract.js, Apache-2.0) for Image to Text and PDF to Word.
   Engine, core and language data (English, Bengali, Hindi) are hosted on
   this site and loaded only when first used; the picture never leaves the
   device. SIOCR.read(canvas, langs, onProgress) -> { text, confidence } */
(function () {
    'use strict';
    const V = '/assets/vendor/ocr/';
    let worker = null, wLangs = '', busy = Promise.resolve();
    let progress = () => {};
    async function getWorker(langs) {
        await window.SIT.loadScript(V + 'tesseract.min.js');
        if (worker && wLangs === langs) return worker;
        if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; }
        worker = await window.Tesseract.createWorker(langs.split('+'), 1, {
            workerPath: V + 'worker.min.js', corePath: V + 'core/', langPath: V + 'lang', gzip: true,
            logger: m => progress(m)
        });
        wLangs = langs; return worker;
    }
    /* Clean the picture for reading: enlarge small text, grey, stretch contrast. */
    function prepare(src) {
        const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight;
        const k = Math.max(1, Math.min(3, 1800 / Math.max(w0, h0))), lim = Math.min(1, 4200 / Math.max(w0 * k, h0 * k));
        const W = Math.round(w0 * k * lim), H = Math.round(h0 * k * lim);
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
        x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H);
        const d = x.getImageData(0, 0, W, H), a = d.data, n = W * H, g = new Float32Array(n);
        for (let i = 0, j = 0; j < n; i += 4, j++) g[j] = (a[i] * 299 + a[i + 1] * 587 + a[i + 2] * 114) / 1000;
        /* Even out shadows and uneven light (phone photos): estimate the paper
           brightness on a coarse grid (brightest nearby cells), then divide it out. */
        const cs = Math.max(16, Math.round(Math.max(W, H) / 40)), gw = Math.ceil(W / cs), gh = Math.ceil(H / cs), cell = new Float32Array(gw * gh);
        for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
            const v = []; for (let y = cy * cs; y < Math.min(H, (cy + 1) * cs); y += 2) for (let xx = cx * cs; xx < Math.min(W, (cx + 1) * cs); xx += 2) v.push(g[y * W + xx]);
            v.sort((p, q) => p - q); cell[cy * gw + cx] = v.length ? v[Math.floor(v.length * 0.9)] : 255;
        }
        const bgc = new Float32Array(gw * gh);
        for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = cy + dy, xx = cx + dx; if (yy >= 0 && xx >= 0 && yy < gh && xx < gw) m = Math.max(m, cell[yy * gw + xx]); } bgc[cy * gw + cx] = (m + cell[cy * gw + cx]) / 2; }
        const hist = new Uint32Array(256);
        for (let y = 0; y < H; y++) {
            const fy = Math.min(gh - 1.001, Math.max(0, y / cs - 0.5)), y0 = fy | 0, ty = fy - y0;
            for (let xx = 0; xx < W; xx++) {
                const fx = Math.min(gw - 1.001, Math.max(0, xx / cs - 0.5)), x0 = fx | 0, tx = fx - x0, k0 = y0 * gw + x0, y1 = Math.min(gh - 1, y0 + 1) * gw + x0, x1 = Math.min(gw - 1, x0 + 1) - x0;
                const bg = (bgc[k0] * (1 - tx) + bgc[k0 + x1] * tx) * (1 - ty) + (bgc[y1] * (1 - tx) + bgc[y1 + x1] * tx) * ty;
                const j = y * W + xx, v = Math.min(255, g[j] * 245 / Math.max(40, bg)); g[j] = v; hist[v | 0]++;
            }
        }
        let lo = 0, acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.01) { lo = v; break; } }
        const span = Math.max(40, 235 - lo);
        for (let i = 0, j = 0; j < n; i += 4, j++) { const v = Math.max(0, Math.min(255, (g[j] - lo) * 255 / span)); a[i] = a[i + 1] = a[i + 2] = v; }
        x.putImageData(d, 0, 0); return c;
    }
    function read(src, langs, onProgress, opts) {
        const job = busy.then(async () => {
            progress = m => { if (onProgress) onProgress(m); };
            const w = await getWorker(langs || 'eng');
            await w.setParameters({ preserve_interword_spaces: '1', tessedit_pageseg_mode: (opts && opts.psm) || '3' });
            const r = await w.recognize((opts && opts.raw) ? src : prepare(src));
            return { text: tidy(r.data.text, langs), confidence: r.data.confidence };
        });
        busy = job.catch(() => {});
        return job;
    }
    /* Tesseract leaves stray spaces inside Bengali/Hindi words and odd line breaks. */
    function tidy(t, langs) {
        t = String(t || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
        if (/ben/.test(langs || '')) t = t.replace(/\u09F7(?=[\u09BE-\u09CC])/g, '').replace(/([\u0980-\u09FF])\s*\|/g, '$1।');
        if (/hin/.test(langs || '')) t = t.replace(/([\u0900-\u097F])\s*\|/g, '$1।');
        if (/ben|hin/.test(langs || '')) t = t.replace(/([\u0980-\u09FF\u0900-\u097F]) (?=[\u09BE-\u09CC\u09D7\u093E-\u094C\u0981-\u0983\u0901-\u0903\u09CD\u094D])/g, '$1');
        return t.trim();
    }
    async function stop() { if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; wLangs = ''; } }
    window.SIOCR = { read, prepare, stop };
})();
