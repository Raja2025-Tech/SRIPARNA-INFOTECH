/* =========================================================
   DIGITAL TOOLS -- shared helpers (window.SIT)
   Loaded on every tools/* page before the tool's own script.
   Everything runs locally; nothing here sends data anywhere
   except the WhatsApp links the visitor chooses to open.
========================================================= */
(function () {
    'use strict';
    const PHONE = '917003872122';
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
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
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
        return new Promise((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = () => rej(new Error('This file could not be opened as a picture. Try a JPG or PNG.'));
            img.src = URL.createObjectURL(file);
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
    /* Remember a tool's inputs between visits (local only). */
    function persist(form, key) {
        const k = 'sit:' + key;
        try {
            const saved = JSON.parse(localStorage.getItem(k) || '{}');
            Object.entries(saved).forEach(([n, v]) => {
                const els = form.querySelectorAll('[name="' + n + '"]');
                els.forEach(el => {
                    if (el.type === 'radio') el.checked = el.value === v;
                    else if (el.type === 'checkbox') el.checked = !!v;
                    else el.value = v;
                });
            });
        } catch (e) {}
        form.addEventListener('input', () => {
            const o = {};
            Array.from(form.elements).forEach(el => {
                if (!el.name || el.type === 'file' || el.dataset.noPersist !== undefined) return;
                if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
                else if (el.type === 'checkbox') o[el.name] = el.checked;
                else o[el.name] = el.value;
            });
            try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {}
        });
    }
    const val = (form, name) => {
        const el = form.elements[name];
        if (!el) return undefined;
        if (el instanceof RadioNodeList) return el.value;
        if (el.type === 'checkbox') return el.checked;
        return el.value;
    };

    window.SIT = { PHONE, $, $$, num, inr, fmt, kb, esc, track, event, waUrl, openWa, download, copy, tabs, drop, loadImage, canvasBlob, loadScript, persist, val };
    tabs(document);
})();
