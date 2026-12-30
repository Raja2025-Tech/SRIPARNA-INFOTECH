/* Shared PDF opener for PDF to image, PDF to Word and Sign PDF:
   reads the file with pdf.js and asks for the password when the PDF is locked. */
(function () {
    'use strict';
    const { pdfjs } = window.SIT;
    /* askPass(retry) -> Promise<string|null> */
    async function openPdf(file, askPass) {
        const pj = await pdfjs(); const data = new Uint8Array(await file.arrayBuffer());
        let password, retry = false;
        for (;;) {
            try { const d = await pj.getDocument({ data: data.slice(), password }).promise; d._sitPass = password; return d; }
            catch (e) {
                if (e && e.name === 'PasswordException') {
                    password = await askPass(retry); retry = true;
                    if (password === null) throw new Error('This PDF needs its password to open.');
                    continue;
                }
                throw new Error('This file could not be opened as a PDF.');
            }
        }
    }
    /* "1-3, 5, 8-" -> [1,2,3,5,8,...n] */
    function pageList(spec, n) {
        spec = String(spec || '').trim(); if (!spec || /^all$/i.test(spec)) return Array.from({ length: n }, (_, i) => i + 1);
        const out = new Set();
        spec.split(/[,\s]+/).forEach(p => {
            const m = p.match(/^(\d*)-(\d*)$/);
            if (m) { const a = +(m[1] || 1), b = +(m[2] || n); for (let i = Math.max(1, a); i <= Math.min(n, b); i++) out.add(i); }
            else if (/^\d+$/.test(p) && +p >= 1 && +p <= n) out.add(+p);
        });
        return [...out].sort((a, b) => a - b);
    }
    /* Phones silently give a blank picture for very large canvases, so cap the page size. */
    const MAXPX = matchMedia('(pointer:coarse)').matches ? 16e6 : 100e6;
    async function renderPage(doc, no, scale, bg) {
        const page = await doc.getPage(no), v1 = page.getViewport({ scale: 1 });
        if (v1.width * v1.height * scale * scale > MAXPX) scale = Math.sqrt(MAXPX / (v1.width * v1.height));
        const vp = page.getViewport({ scale });
        const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const x = c.getContext('2d'); x.fillStyle = bg || '#fff'; x.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: x, viewport: vp }).promise; page.cleanup();
        return c;
    }
    /* Inline password prompt inside a host element. */
    function passPrompt(host) {
        return retry => new Promise(res => {
            host.hidden = false;
            host.innerHTML = '<p class="' + (retry ? 't-warn' : 't-note') + '">' + (retry ? 'Wrong password. Try again.' : 'This PDF is locked. Type its password to open it here.') + '</p>' +
                '<div class="t-inline"><input class="f-input" type="password" aria-label="PDF password" autocomplete="off"><button type="button" class="t-btn primary">Open</button><button type="button" class="t-btn">Cancel</button></div>';
            const inp = host.querySelector('input'), [ok, no] = host.querySelectorAll('button');
            inp.focus();
            const done = v => { host.hidden = true; host.innerHTML = ''; res(v); };
            ok.addEventListener('click', () => done(inp.value));
            inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(inp.value); });
            no.addEventListener('click', () => done(null));
        });
    }
    window.SIPDF = { openPdf, pageList, renderPage, passPrompt };
})();
