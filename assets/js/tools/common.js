/* =========================================================
   DIGITAL TOOLS -- shared helpers (window.SIT)
   Loaded on every tools/* page before the tool's own script.
   Everything runs locally; nothing here sends data anywhere
   except the WhatsApp links the visitor chooses to open.
========================================================= */
(function () {
    'use strict';
    const PHONE = '917003872122';
    // Remember the last tools opened, for "Recently used" on /digital-tools.
    // Kept only in this browser; paths only, never what was typed or opened.
    (function () {
        const p = location.pathname.replace(/\.html$/, '');
        if (!/^\/(bn\/)?tools\/[a-z0-9-]+$/.test(p)) return;
        try {
            const l = JSON.parse(localStorage.getItem('si_recent') || '[]');
            localStorage.setItem('si_recent', JSON.stringify([p].concat((Array.isArray(l) ? l : []).filter(x => x !== p)).slice(0, 8)));
        } catch (e) {}
    })();
    const $ = (s, r) => (r || document).querySelector(s);
    const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
    const num = (v, d) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : (d === undefined ? 0 : d); };
    const inr = (n, dp) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: dp === undefined ? 0 : dp, minimumFractionDigits: dp || 0 });
    const fmt = (n, dp) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: dp === undefined ? 2 : dp });
    const kb = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(2) + ' MB';
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const track = (label, cat) => { try { window.gtag && gtag('event', 'generate_lead', { event_category: cat || 'Tool', event_label: label, value: 1 }); } catch (e) {} };
    const event = (name, params) => { try { window.gtag && gtag('event', name, params || {}); } catch (e) {} };
    const waUrl = text => 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(text);

    function openWa(text, label) {
        track(label || 'Tool WhatsApp', 'Tool');
        window.open(waUrl(text), '_blank', 'noopener');
    }
    function download(blob, name) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        event('tool_download', { file_name: name });
    }
    async function copy(text, btn) {
        try { await navigator.clipboard.writeText(text); }
        catch (e) {
            const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t);
            t.select(); document.execCommand('copy'); t.remove();
        }
        if (btn) { const o = btn.innerHTML; btn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Copied'; setTimeout(() => { btn.innerHTML = o; }, 1500); }
    }
    /* Tabs: [role=tablist] > button[role=tab][aria-controls] */
    function tabs(root) {
        $$('[role="tablist"]', root).forEach(list => {
            const btns = $$('[role="tab"]', list);
            const pick = b => btns.forEach(x => {
                const on = x === b; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
                const p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !on;
            });
            btns.forEach((b, i) => {
                b.addEventListener('click', () => { pick(b); list.dispatchEvent(new CustomEvent('tabchange', { detail: b })); });
                b.addEventListener('keydown', e => {
                    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                    const n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length]; n.focus(); n.click();
                });
            });
        });
    }
    /* File drop zone: label.t-drop containing input[type=file] */
    function drop(zone, onFiles) {
        const input = $('input[type="file"]', zone);
        input.addEventListener('change', () => { if (input.files.length) onFiles(Array.from(input.files)); input.value = ''; });
        ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('over'); }));
        ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('over'); }));
        zone.addEventListener('drop', e => { if (e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files)); });
    }
    function loadImage(file) {
        const open = blob => new Promise((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = () => rej(new Error('This file could not be opened as a picture. Try a JPG or PNG.'));
            img.src = URL.createObjectURL(blob);
        });
        /* iPhone photos (HEIC) open only in Safari; convert them anywhere else. */
        const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || '');
        return open(file).catch(async e => {
            if (!heic) throw e;
            await loadScript('/assets/vendor/heic2any.min.js');
            let r = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.95 });
            return open(Array.isArray(r) ? r[0] : r);
        });
    }
    const canvasBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
    function loadScript(src) {
        return new Promise((res, rej) => {
            if (document.querySelector('script[data-src="' + src + '"]')) return res();
            const s = document.createElement('script'); s.src = src; s.dataset.src = src;
            s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s);
        });
    }
    /* Form state <-> object, used for remembering inputs and share links. */
    function stateOf(form) {
        const o = {};
        Array.from(form.elements).forEach(el => {
            if (!el.name || el.type === 'file' || el.dataset.noPersist !== undefined) return;
            if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
            else if (el.type === 'checkbox') o[el.name] = el.checked;
            else o[el.name] = el.value;
        });
        return o;
    }
    function applyState(form, saved) {
        Object.entries(saved || {}).forEach(([n, v]) => {
            form.querySelectorAll('[name="' + CSS.escape(n) + '"]').forEach(el => {
                if (el.type === 'radio') el.checked = el.value === v;
                else if (el.type === 'checkbox') el.checked = !!v;
                else el.value = v;
            });
        });
    }
    const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const dec = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
    /* Remember a tool's inputs between visits (local only). A shared link
       (#s=...) wins over what was remembered. Extra state that is not a form
       field (e.g. a table of rows) can ride along via getExtra/setExtra. */
    function persist(form, key, getExtra, setExtra) {
        const k = 'sit:' + key;
        let saved = null;
        try {
            const m = location.hash.match(/^#s=([\w-]+)/);
            const sh = m ? dec(m[1]) : null;
            if (sh && (!sh.__f || sh.__f === form.id)) { saved = sh; form.dataset.shared = '1'; }
            else saved = JSON.parse(localStorage.getItem(k) || 'null');
        } catch (e) {}
        if (saved) { if (setExtra && saved.__x) setExtra(saved.__x); applyState(form, saved); }
        const save = () => { const o = stateOf(form); if (getExtra) o.__x = getExtra(); try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} };
        form.addEventListener('input', save);
        form.addEventListener('change', save);
        form._sit = { key, getExtra, save };
    }
    /* Share link with the current inputs in the URL hash. */
    async function share(form, btn, title) {
        const o = stateOf(form); o.__f = form.id; if (form._sit && form._sit.getExtra) o.__x = form._sit.getExtra();
        const url = location.origin + location.pathname + '#s=' + enc(o);
        event('tool_share', { tool: location.pathname });
        if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: title || document.title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        copy(url, btn);
    }
    /* Buttons with data-share="formId" / data-print are wired automatically. */
    function wireButtons(root) {
        $$('[data-share]', root).forEach(b => b.addEventListener('click', () => { const f = document.getElementById(b.dataset.share); if (f) share(f, b); }));
        $$('[data-print]', root).forEach(b => b.addEventListener('click', () => { event('tool_print', { tool: location.pathname }); window.print(); }));
    }

    /* Minimal ZIP writer (stored, no compression -- images/PDFs are already
       compressed). files: [{name, blob}] -> Blob */
    const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    async function zip(files) {
        const te = new TextEncoder(), parts = [], central = []; let off = 0;
        const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
        const seen = {};
        for (const f of files) {
            let name = f.name; if (seen[name]) { const i = name.lastIndexOf('.'); name = name.slice(0, i) + '-' + (++seen[f.name]) + name.slice(i); } else seen[name] = 1;
            const data = new Uint8Array(await f.blob.arrayBuffer()), nm = te.encode(name), crc = crc32(data);
            const h = new DataView(new ArrayBuffer(30));
            h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
            h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
            h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
            parts.push(h, nm, data);
            const c = new DataView(new ArrayBuffer(46));
            c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
            c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
            c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
            central.push(c, nm); off += 30 + nm.length + data.length;
        }
        const csize = central.reduce((s, x) => s + (x.byteLength || x.length), 0);
        const e = new DataView(new ArrayBuffer(22));
        e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
        return new Blob([...parts, ...central, e], { type: 'application/zip' });
    }
    /* Indian-system amount in words, for bills. */
    function words(n) {
        const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
        const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
        const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
        const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
        n = Math.round(Math.abs(Number(n) || 0) * 100) / 100;
        const r = Math.floor(n), p = Math.round((n - r) * 100);
        const conv = x => {
            if (!x) return 'Zero'; const out = [];
            const cr = Math.floor(x / 1e7); if (cr) out.push((cr > 999 ? conv(cr) : three(cr)) + ' Crore'); x %= 1e7;
            const l = Math.floor(x / 1e5); if (l) out.push(two(l) + ' Lakh'); x %= 1e5;
            const th = Math.floor(x / 1000); if (th) out.push(two(th) + ' Thousand'); x %= 1000;
            if (x) out.push(three(x)); return out.join(' ');
        };
        return 'Rupees ' + conv(r) + (p ? ' and ' + two(p) + ' Paise' : '') + ' Only';
    }
    /* PDF libraries, loaded on first use. */
    let _pj = null;
    async function pdfjs() { if (!_pj) { _pj = await import('/assets/vendor/pdfjs/pdf.min.mjs'); _pj.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdfjs/pdf.worker.min.mjs'; } return _pj; }
    async function pdflib() { await loadScript('/assets/vendor/pdf-lib.min.js'); return window.PDFLib; }
    /* Open a PDF with pdf-lib, first removing any encryption with qpdf.
       pdf-lib's ignoreEncryption copies still-encrypted streams, so pages of a
       print/copy-restricted PDF (bank statements, e-Aadhaar) came out blank or
       broken after merge, extract, organize or sign. Restriction-only PDFs open
       without a password; for a PDF that needs one, pass it (or get a clear
       error naming the file). Returns { doc, data }. */
    async function plainPdf(input, name, password) {
        const P = await pdflib(), data = input instanceof Uint8Array ? input : new Uint8Array(await input.arrayBuffer());
        const who = name ? '"' + name + '"' : 'This PDF';
        try { const doc = await P.PDFDocument.load(data, { updateMetadata: false }); if (!doc.isEncrypted) return { doc, data }; }
        catch (e) { if (!/encrypt/i.test(e && e.message || '')) throw new Error(who + ' could not be opened as a PDF. It may be damaged.'); }
        const m = await qpdf(); m.FS.writeFile('/in.pdf', data);
        let rc = m.run(['--decrypt', '/in.pdf', '/out.pdf']);
        if ((rc !== 0 && rc !== 3) && password) { m.FS.writeFile('/in.pdf', data); rc = m.run(['--password=' + password, '--decrypt', '/in.pdf', '/out.pdf']); }
        if (rc === 0 || rc === 3) { const out = m.FS.readFile('/out.pdf'); return { doc: await P.PDFDocument.load(out, { updateMetadata: false }), data: out }; }
        const err = new Error(who + ' needs its password to open. Remove the password first with our PDF Password Remover (you need it once), then try again.'); err.needsPassword = true; throw err;
    }
    /* qpdf (WebAssembly) for real PDF encryption and decryption. */
    let _qp = null;
    async function qpdf() {
        if (!_qp) { await loadScript('/assets/vendor/qpdf/qpdf.js'); _qp = window.Module; }
        const errs = [], outs = [];
        const m = await _qp({ locateFile: () => '/assets/vendor/qpdf/qpdf.wasm', noInitialRun: true, print: t => outs.push(t), printErr: t => errs.push(t) });
        m.errs = errs; m.outs = outs;
        /* This build writes errors straight to the console, so catch them during a run. */
        m.run = args => {
            const ce = console.error, cw = console.warn; console.error = console.warn = (...a) => errs.push(a.join(' '));
            try { return m.callMain(args); } finally { console.error = ce; console.warn = cw; }
        };
        return m;
    }
    const baseName = n => String(n || 'file').replace(/\.[^.]+$/, '').replace(/[^\w\u0980-\u09FF\u0900-\u097F-]+/g, '-').replace(/^-+|-+$/g, '') || 'file';
    /* Open a ready-made HTML page in a new tab. When the browser blocks the
       pop-up (common on phones and inside WhatsApp/Facebook), show a button
       instead, since a tap on a link always opens. */
    function openHtml(html) {
        const w = window.open('', '_blank');
        if (w) { w.document.write(html); w.document.close(); return; }
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
        let bar = document.getElementById('sitPrintBar');
        if (!bar) { bar = document.createElement('div'); bar.id = 'sitPrintBar'; bar.className = 't-printbar'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
        bar.innerHTML = '<span>Your page is ready.</span> <a class="t-btn primary" target="_blank" rel="noopener" href="' + url + '"><i class="fa-solid fa-print" aria-hidden="true"></i> Open to print / save PDF</a> <button type="button" class="t-btn small" aria-label="Close">✕</button>';
        bar.querySelector('button').onclick = () => bar.remove();
        bar.querySelector('a').addEventListener('click', () => setTimeout(() => bar.remove(), 500));
    }
    /* Open a clean printable page (A4) in a new tab and print it. */
    function printDoc(title, css, body, opts) {
        opts = opts || {};
        const html = '<!DOCTYPE html><html lang="' + (opts.lang || 'en') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>@page{size:' + (opts.page || 'A4') + ';margin:' + (opts.margin || '14mm') + '}*{box-sizing:border-box}body{font-family:Arial,"Noto Sans Bengali","Nirmala UI","Noto Sans Devanagari",sans-serif;color:#111;margin:0}' +
            '@media screen{body{max-width:860px;margin:16px auto;padding:0 12px;background:#f1f5f9}.sheet{background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.1);padding:14mm}.pbtn{display:block;margin:0 0 14px auto;padding:10px 18px;font-size:12pt;border:0;border-radius:8px;background:#0066FF;color:#fff;cursor:pointer}}@media print{.pbtn{display:none}.sheet{padding:0}}' + css +
            '</style></head><body><button class="pbtn" onclick="window.print()">Print / Save as PDF</button><div class="sheet">' + body + '</div><script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>';
        event('tool_print', { tool: location.pathname });
        openHtml(html);
    }
    /* Today's date as YYYY-MM-DD in the visitor's own time zone (toISOString is UTC). */
    const today = (d) => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const val = (form, name) => {
        const el = form.elements[name];
        if (!el) return undefined;
        if (el instanceof RadioNodeList) return el.value;
        if (el.type === 'checkbox') return el.checked;
        return el.value;
    };

    window.SIT = { PHONE, $, $$, num, inr, fmt, kb, esc, track, event, waUrl, openWa, download, copy, tabs, drop, loadImage, canvasBlob, loadScript, persist, val, share, stateOf, applyState, zip, words, pdfjs, pdflib, plainPdf, qpdf, baseName, printDoc, openHtml, today };
    tabs(document);
    wireButtons(document);
})();
