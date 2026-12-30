/* PDF Watermark Remover engine (no UI). Finds watermarks in a PDF as real
   objects — text, images, Acrobat/Word watermark blocks, watermark layers,
   repeated faded drawings and watermark annotations — and removes the ones
   chosen, cutting them out of the page's drawing instructions. Everything
   else on the page is kept byte for byte.
   Needs pdf-lib (window.PDFLib). Exposes window.SIWM:
     analyze(bytes)                    -> { pages, scanned, cands: [...] }
     findText(an, query)               -> extra candidate for typed text, or null
     apply(bytes, an, ids)             -> Promise<Uint8Array> cleaned PDF
   A watermark that is part of a scanned page picture is pixels, not an
   object, so it can't be cut out here (the page offers a separate cleaner). */
(function (root) {
    'use strict';
    const L = () => root.PDFLib;
    const WS = new Uint8Array(256), DL = new Uint8Array(256);
    [0, 9, 10, 12, 13, 32].forEach(c => { WS[c] = 1; });
    '()<>[]{}/%'.split('').forEach(c => { DL[c.charCodeAt(0)] = 1; });

    /* ---------- content stream tokenizer ---------- */
    function lex(b) {
        const n = b.length; let i = 0;
        const skip = () => { for (;;) { while (i < n && WS[b[i]]) i++; if (b[i] === 37) { while (i < n && b[i] !== 10 && b[i] !== 13) i++; } else return; } };
        function str() { // after '('
            const out = []; let depth = 1; i++;
            while (i < n) {
                const c = b[i++];
                if (c === 92) {
                    const d = b[i++];
                    if (d === 110) out.push(10); else if (d === 114) out.push(13); else if (d === 116) out.push(9);
                    else if (d === 98) out.push(8); else if (d === 102) out.push(12);
                    else if (d >= 48 && d <= 55) { let v = d - 48; for (let k = 0; k < 2 && b[i] >= 48 && b[i] <= 55; k++) v = v * 8 + b[i++] - 48; out.push(v & 255); }
                    else if (d === 13) { if (b[i] === 10) i++; }
                    else if (d !== 10) out.push(d);
                } else if (c === 40) { depth++; out.push(c); }
                else if (c === 41) { if (--depth === 0) break; out.push(c); }
                else out.push(c);
            }
            return { str: Uint8Array.from(out) };
        }
        function hex() { // after '<'
            i++; let h = '';
            while (i < n && b[i] !== 62) { const c = b[i++]; if (!WS[c]) h += String.fromCharCode(c); }
            i++; if (h.length % 2) h += '0';
            const out = new Uint8Array(h.length / 2); for (let k = 0; k < out.length; k++) out[k] = parseInt(h.substr(k * 2, 2), 16) || 0;
            return { str: out };
        }
        function word() { const s = i; while (i < n && !WS[b[i]] && !DL[b[i]]) i++; return String.fromCharCode.apply(null, b.subarray(s, i)); }
        function value() {
            skip(); if (i >= n) return undefined;
            const c = b[i];
            if (c === 40) return str();
            if (c === 60) { if (b[i + 1] === 60) { i += 2; return dict(); } return hex(); }
            if (c === 91) { i++; const a = []; for (;;) { skip(); if (i >= n) return a; if (b[i] === 93) { i++; return a; } const v = value(); if (v === undefined) return a; if (v && v.op) return a; a.push(v); } }
            if (c === 47) { i++; return { name: word() }; }
            if (c === 41 || c === 62 || c === 93 || c === 123 || c === 125) { i++; return null; }
            const w = word(); if (!w) { i++; return null; }
            if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) return +w;
            if (w === 'true' || w === 'false') return w === 'true';
            if (w === 'null') return null;
            return { op: w };
        }
        function dict() { const d = {}; for (;;) { skip(); if (i >= n) return d; if (b[i] === 62 && b[i + 1] === 62) { i += 2; return d; } const k = value(); if (!k || !k.name) { if (k === undefined) return d; continue; } d[k.name] = value(); } }
        const ops = []; let args = [], start = -1;
        while (i < n) {
            skip(); if (i >= n) break;
            const at = i, v = value();
            if (v === undefined) break;
            if (start < 0) start = at;
            if (v && v.op) {
                if (v.op === 'BI') { // inline image: skip to the EI that ends it
                    for (;;) { skip(); if (i >= n) break; if (b[i] === 73 && b[i + 1] === 68 && (WS[b[i + 2]] || i + 2 >= n)) { i += 3; break; } value(); }
                    while (i < n && !(WS[b[i - 1]] && b[i] === 69 && b[i + 1] === 73 && (i + 2 >= n || WS[b[i + 2]]))) i++;
                    i += 2;
                }
                ops.push({ op: v.op, args, s: start, e: i }); args = []; start = -1;
            } else args.push(v);
        }
        return ops;
    }

    /* ---------- small matrix helpers ---------- */
    const mul = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
    const ID = [1, 0, 0, 1, 0, 0];

    /* ---------- pdf-lib object helpers ---------- */
    function get(doc, o) { const P = L(); return o instanceof P.PDFRef ? doc.context.lookup(o) : o; }
    function dval(doc, d, k) { const P = L(); if (!d || !(d instanceof P.PDFDict)) return undefined; return get(doc, d.get(P.PDFName.of(k))); }
    function nameOf(o) { const P = L(); return o instanceof P.PDFName ? o.asString().slice(1) : ''; }
    function numOf(o) { const P = L(); return o instanceof P.PDFNumber ? o.asNumber() : undefined; }
    function strOf(o) { const P = L(); if (o instanceof P.PDFString || o instanceof P.PDFHexString) { try { return o.decodeText(); } catch (e) { return ''; } } return ''; }
    function streamBytes(s) {
        const P = L();
        if (s instanceof P.PDFRawStream) return P.decodePDFRawStream(s).decode();
        if (s && typeof s.getUnencodedContents === 'function') return s.getUnencodedContents();
        if (s && typeof s.getContents === 'function') return s.getContents();
        return new Uint8Array(0);
    }
    const refKey = r => r ? r.objectNumber + ' ' + r.generationNumber : '';
    function hash(bytes) { let h = 2166136261; for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + bytes.length; }

    /* ---------- font decoding (text shown on screen) ---------- */
    const GLYPH = { space: ' ', period: '.', comma: ',', hyphen: '-', colon: ':', semicolon: ';', exclam: '!', question: '?', quotesingle: "'", quotedbl: '"', parenleft: '(', parenright: ')', slash: '/', ampersand: '&', at: '@', underscore: '_', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
    const WIN = { 128: '€', 145: '‘', 146: '’', 147: '“', 148: '”', 149: '•', 150: '–', 151: '—', 153: '™' };
    function parseCMap(text) {
        const map = new Map(); let bytes = 1;
        const hx = s => s.replace(/[<>\s]/g, '');
        const uni = h => { let s = ''; for (let k = 0; k + 4 <= h.length; k += 4) s += String.fromCharCode(parseInt(h.substr(k, 4), 16)); return s; };
        const cs = /begincodespacerange([\s\S]*?)endcodespacerange/.exec(text);
        if (cs) { const m = /<([0-9a-fA-F]+)>/.exec(cs[1]); if (m) bytes = Math.max(1, m[1].length / 2); }
        text.replace(/beginbfchar([\s\S]*?)endbfchar/g, (_, body) => {
            body.replace(/<([0-9a-fA-F\s]+)>\s*<([0-9a-fA-F\s]*)>/g, (__, a, u) => { map.set(parseInt(hx(a), 16), uni(hx(u))); return ''; }); return '';
        });
        text.replace(/beginbfrange([\s\S]*?)endbfrange/g, (_, body) => {
            body.replace(/<([0-9a-fA-F\s]+)>\s*<([0-9a-fA-F\s]+)>\s*(<[0-9a-fA-F\s]*>|\[[^\]]*\])/g, (__, a, z, t) => {
                const lo = parseInt(hx(a), 16), hi = Math.min(parseInt(hx(z), 16), lo + 65535);
                if (t[0] === '[') { const list = t.match(/<[0-9a-fA-F\s]*>/g) || []; for (let c = lo; c <= hi && c - lo < list.length; c++) map.set(c, uni(hx(list[c - lo]))); }
                else { const h = hx(t), base = parseInt(h.slice(-4), 16), pre = uni(h.slice(0, -4)); for (let c = lo; c <= hi; c++) map.set(c, pre + String.fromCharCode(base + c - lo)); }
                return '';
            }); return '';
        });
        return { map, bytes };
    }
    function fontDecoder(doc, fdict) {
        const P = L();
        const sub = nameOf(dval(doc, fdict, 'Subtype')), base = nameOf(dval(doc, fdict, 'BaseFont'));
        let cm = null; const tu = dval(doc, fdict, 'ToUnicode');
        if (tu instanceof P.PDFRawStream) { try { cm = parseCMap(new TextDecoder('latin1').decode(streamBytes(tu))); } catch (e) { cm = null; } }
        const type0 = sub === 'Type0', width = type0 ? 2 : 1;
        let diff = null; const enc = dval(doc, fdict, 'Encoding');
        if (enc instanceof P.PDFDict) {
            const d = dval(doc, enc, 'Differences');
            if (d instanceof P.PDFArray) { diff = {}; let code = 0; d.asArray().forEach(o => { const v = get(doc, o); if (v instanceof P.PDFNumber) code = v.asNumber(); else if (v instanceof P.PDFName) { const g = nameOf(v); diff[code++] = GLYPH[g] || (g.length === 1 ? g : /^uni[0-9A-F]{4}$/.test(g) ? String.fromCharCode(parseInt(g.slice(3), 16)) : ''); } }); }
        }
        return {
            base, type0,
            text(bytes) {
                let s = '';
                if (cm && cm.map.size) {
                    const w = cm.bytes || width;
                    for (let k = 0; k + w <= bytes.length; k += w) { let c = 0; for (let j = 0; j < w; j++) c = c * 256 + bytes[k + j]; const u = cm.map.get(c); s += u === undefined ? '' : u; }
                    return s;
                }
                if (type0) return ''; // no way to read glyph ids without a map
                for (let k = 0; k < bytes.length; k++) { const c = bytes[k]; s += diff && diff[c] !== undefined ? diff[c] : WIN[c] || (c >= 32 && c !== 127 ? String.fromCharCode(c) : ''); }
                return s;
            }
        };
    }

    /* ---------- watermark wording seen in the wild ---------- */
    const WORDS = /confidential|draft|sample|specimen|copy|duplicate|watermark|trial|evaluation|preview|demo|unregistered|not for (sale|resale|distribution)|do not copy|for review|internal use|cancelled|void|paid|original|scanned with|made with|created (with|by)|generated (by|with|using)|converted (by|with|using)|edited (with|by)|camscanner|ilovepdf|smallpdf|pdfelement|wondershare|foxit|nitro|sejda|pdf24|pdfescape|sodapdf|pdfcandy|adobe scan|docscanner|tap ?scanner|genius scan|clear ?scan|microsoft lens|office lens|www\.|https?:/i;

    const BRAND = /scanned with|made with|created (with|by)|generated (by|with|using)|converted (by|with|using)|edited (with|by)|camscanner|ilovepdf|smallpdf|pdfelement|wondershare|foxit|nitro|sejda|pdf24|pdfescape|sodapdf|pdfcandy|adobe scan|docscanner|tap ?scanner|genius scan|clear ?scan|microsoft lens|office lens|trial|evaluation|unregistered|demo version/i;

    /* ---------- analysis ---------- */
    function analyze(bytesIn, docIn) {
        const P = L();
        const doc = docIn;
        const pages = doc.getPages(), N = pages.length;
        const streams = {}; // key -> { bytes, kind:'page'|'form', page, ref }
        const formSeen = new Map(); // ref key -> analysis items (forms are shared)
        const runs = [], images = [], marks = [], blocks = [], forms = [];
        const fontCache = new Map(), formText = new Map();
        const scanned = new Array(N).fill(false);
        const pageArea = pages.map(p => { const { width, height } = p.getSize(); return Math.max(1, width * height); });

        function fontsOf(res) { return dval(doc, res, 'Font'); }
        function decoderFor(res, name) {
            const fd = fontsOf(res), raw = fd instanceof P.PDFDict ? fd.get(P.PDFName.of(name)) : null;
            const key = raw instanceof P.PDFRef ? refKey(raw) : null;
            if (key && fontCache.has(key)) return fontCache.get(key);
            const f = get(doc, raw), dec = f instanceof P.PDFDict ? fontDecoder(doc, f) : { base: name, text: () => '' };
            if (key) fontCache.set(key, dec); return dec;
        }
        function gsAlpha(res, name, st) {
            const g = dval(doc, dval(doc, res, 'ExtGState'), name); if (!(g instanceof P.PDFDict)) return;
            const ca = numOf(dval(doc, g, 'ca')), CA = numOf(dval(doc, g, 'CA'));
            if (ca !== undefined) st.ca = ca; if (CA !== undefined) st.CA = CA;
            const sm = dval(doc, g, 'SMask'); if (sm instanceof P.PDFDict) st.smask = true;
        }
        function propOf(res, arg) { // BDC property: inline dict or /Name in /Properties
            if (arg && arg.name) { const pd = dval(doc, dval(doc, res, 'Properties'), arg.name); return { ref: pd }; }
            return { inline: arg || {} };
        }
        function ocgName(o) {
            if (!(o instanceof P.PDFDict)) return '';
            const t = nameOf(dval(doc, o, 'Type'));
            if (t === 'OCMD') { const g = dval(doc, o, 'OCGs'); if (g instanceof P.PDFDict) return strOf(dval(doc, g, 'Name')); if (g instanceof P.PDFArray) return g.asArray().map(x => strOf(dval(doc, get(doc, x), 'Name'))).join(' '); return ''; }
            return strOf(dval(doc, o, 'Name'));
        }
        function isWmProp(tag, p) {
            if (p.inline) { const st = p.inline.Subtype, ty = p.inline.Type; return tag === 'Artifact' && ((st && /watermark/i.test(st.name || '')) || (ty && /watermark/i.test(ty.name || ''))) ? 'Acrobat/Word watermark' : ''; }
            const d = p.ref;
            if (d instanceof P.PDFDict) {
                if (tag === 'OC') { const nm = ocgName(d); return /water|draft|confid|stamp|wm\b/i.test(nm) ? 'layer "' + nm + '"' : ''; }
                if (tag === 'Artifact' && /watermark/i.test(nameOf(dval(doc, d, 'Subtype')))) return 'Acrobat/Word watermark';
            }
            return '';
        }

        /* walk one content stream with a starting state */
        function walk(key, bytes, res, st0, pageIx, depth) {
            const ops = lex(bytes);
            const stack = []; let st = Object.assign({}, st0);
            let tm = ID, tlm = ID, font = null, size = 0, tr = 0, run = null;
            const mc = []; let inBT = false;
            let blockStart = -1, blockOps = null, qDepth = 0;
            const wmCtx = () => { for (let k = mc.length - 1; k >= 0; k--) if (mc[k].wm) return mc[k].wm; return st0.wmMark || null; };
            const endRun = () => { if (run) { runs.push(run); run = null; } };
            for (let oi = 0; oi < ops.length; oi++) {
                const o = ops[oi], a = o.args;
                switch (o.op) {
                    case 'q': stack.push(Object.assign({}, st)); if (qDepth++ === 0) { blockStart = o.s; blockOps = { paint: 0, text: 0, img: 0, alpha: 1 }; } break;
                    case 'Q': if (stack.length) st = stack.pop(); if (qDepth > 0 && --qDepth === 0 && blockOps) {
                        if (blockOps.paint && !blockOps.text && !blockOps.img && !inBT) blocks.push({ key, s: blockStart, e: o.e, page: pageIx, h: hash(bytes.subarray(blockStart, o.e)), alpha: blockOps.alpha, wm: wmCtx() });
                        blockOps = null; }
                        break;
                    case 'cm': if (a.length === 6) st.ctm = mul(a, st.ctm); break;
                    case 'gs': if (a[0] && a[0].name) { gsAlpha(res, a[0].name, st); if (blockOps) blockOps.alpha = Math.min(blockOps.alpha, st.ca); } break;
                    case 'g': st.light = +a[0]; break;
                    case 'rg': st.light = (a[0] + a[1] + a[2]) / 3; break;
                    case 'k': st.light = (1 - a[3]) * (1 - (a[0] + a[1] + a[2]) / 3); break;
                    case 'sc': case 'scn': if (a.length === 1 && typeof a[0] === 'number') st.light = a[0]; else if (a.length === 3) st.light = (a[0] + a[1] + a[2]) / 3; else if (a.length === 4) st.light = (1 - a[3]) * (1 - (a[0] + a[1] + a[2]) / 3); break;
                    case 'BDC': case 'BMC': {
                        const tag = a[0] && a[0].name || '', p = o.op === 'BDC' ? propOf(res, a[1]) : { inline: {} };
                        const why = isWmProp(tag, p);
                        mc.push({ s: o.s, wm: why ? { why, key, s: o.s, page: pageIx, texts: [], imgs: 0, cuts: [] } : null, open: true });
                        break;
                    }
                    case 'EMC': { const m = mc.pop(); if (m && m.wm) { m.wm.e = o.e; marks.push(m.wm); } break; }
                    case 'BT': inBT = true; tm = tlm = ID; break;
                    case 'ET': inBT = false; endRun(); break;
                    case 'Tf': font = a[0] && a[0].name ? decoderFor(res, a[0].name) : null; size = +a[1] || 0; break;
                    case 'Tr': tr = +a[0] || 0; break;
                    case 'Tm': if (a.length === 6) tm = tlm = a.slice(); break;
                    case 'Td': case 'TD': tlm = mul([1, 0, 0, 1, +a[0] || 0, +a[1] || 0], tlm); tm = tlm; break;
                    case 'T*': break;
                    case 'Tj': case 'TJ': case "'": case '"': {
                        if (blockOps) blockOps.text++;
                        let raw = [];
                        if (o.op === 'TJ') (a[0] || []).forEach(x => { if (x && x.str) raw.push(x.str); });
                        else { const sv = a[a.length - 1]; if (sv && sv.str) raw.push(sv.str); }
                        let text = font ? raw.map(r => font.text(r)).join('') : '';
                        const m = mul(tm, st.ctm), sc = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
                        let ang = Math.round(Math.atan2(m[1], m[0]) * 180 / Math.PI); if (ang < 0) ang += 360;
                        const eff = Math.round(size * sc * 10) / 10, alpha = Math.min(st.ca, 1);
                        const fid = (font && font.base || '') + '|' + Math.round(eff) + '|' + ang + '|' + (Math.round(alpha * 20)) + '|' + (Math.round((st.light || 0) * 10)) + '|' + (tr === 3 || tr === 7 ? 'hide' : '');
                        const wm = wmCtx();
                        if (wm) wm.texts.push(text);
                        if (formText.has(key)) formText.get(key).push(text);
                        if (run && run.fid !== fid) endRun();
                        if (!run) run = { key, page: pageIx, fid, font: font && font.base || '', size: eff, angle: ang, alpha, light: st.light || 0, hidden: tr === 3 || tr === 7, text: '', ops: [], wm, form: depth > 0 ? key : '' };
                        run.ops.push({ s: o.s, e: o.e, op: o.op, t: text, at: run.text.length });
                        run.text += text;
                        break;
                    }
                    case 'Do': {
                        if (blockOps) blockOps.img++;
                        const nm = a[0] && a[0].name; if (!nm) break;
                        const xd = dval(doc, res, 'XObject'), rawRef = xd instanceof P.PDFDict ? xd.get(P.PDFName.of(nm)) : null, x = get(doc, rawRef);
                        if (!(x instanceof P.PDFRawStream || (x && x.dict))) break;
                        const sub = nameOf(dval(doc, x.dict, 'Subtype')), rk = rawRef instanceof P.PDFRef ? refKey(rawRef) : key + '#' + nm;
                        const wm = wmCtx();
                        const area = Math.abs(st.ctm[0] * st.ctm[3] - st.ctm[1] * st.ctm[2]);
                        if (sub === 'Image') {
                            if (wm) wm.imgs++;
                            const w = numOf(dval(doc, x.dict, 'Width')) || 0, h = numOf(dval(doc, x.dict, 'Height')) || 0;
                            let ang = Math.round(Math.atan2(st.ctm[1], st.ctm[0]) * 180 / Math.PI); if (ang < 0) ang += 360;
                            images.push({ key, s: o.s, e: o.e, page: pageIx, ref: rk, w, h, alpha: Math.min(st.ca, 1), cover: area / pageArea[pageIx], smask: !!dval(doc, x.dict, 'SMask') || st.smask, angle: ang, wm, form: depth > 0 ? key : '' });
                        } else if (sub === 'Form') {
                            const pi = dval(doc, x.dict, 'PieceInfo'), oc = dval(doc, x.dict, 'OC');
                            let why = '';
                            if (pi instanceof P.PDFDict) { const s = pi.toString(); if (/Watermark/i.test(s)) why = 'Acrobat watermark'; }
                            if (!why && oc) { const nm2 = ocgName(oc); if (/water|draft|confid|stamp/i.test(nm2)) why = 'layer "' + nm2 + '"'; }
                            const fwm = wm || (why ? { why, key, s: o.s, e: o.e, page: pageIx, texts: [], imgs: 0, single: true } : null);
                            forms.push({ key, s: o.s, e: o.e, page: pageIx, ref: rk, wm: fwm, area: area });
                            if (why && !wm) marks.push(fwm);
                            if (depth < 4 && rawRef instanceof P.PDFRef) {
                                const fk = 'x:' + rk;
                                if (!formSeen.has(fk)) {
                                    formSeen.set(fk, [pageIx]); formText.set(fk, []);
                                    const fb = streamBytes(x); streams[fk] = { kind: 'form', ref: rawRef, bytes: fb };
                                    let fres = dval(doc, x.dict, 'Resources'); if (!(fres instanceof P.PDFDict)) fres = res;
                                    const m = dval(doc, x.dict, 'Matrix'); let fm = ID;
                                    if (m instanceof P.PDFArray && m.size() === 6) fm = m.asArray().map(v => numOf(get(doc, v)) || 0);
                                    walk(fk, fb, fres, { ctm: mul(fm, st.ctm), ca: st.ca, light: st.light, wmMark: fwm }, pageIx, depth + 1);
                                } else { formSeen.get(fk).push(pageIx); if (fwm) fwm.texts.push(...(formText.get(fk) || [])); }
                            }
                        }
                        break;
                    }
                    default:
                        if (blockOps && /^(f\*?|F|B\*?|b\*?|S|s|sh)$/.test(o.op)) blockOps.paint++;
                }
                // Inside a watermark block, cut only what draws and keep colour/position
                // changes, so the rest of the page looks exactly as before.
                const wmb = wmCtx();
                if (wmb && wmb.key === key && wmb.cuts) {
                    if (/^(Tj|TJ|'|"|Do|BI|sh)$/.test(o.op)) wmb.cuts.push({ s: o.s, e: o.e, op: o.op });
                    else if (/^(f\*?|F|B\*?|b\*?|S|s)$/.test(o.op)) wmb.cuts.push({ s: o.s, e: o.e, op: o.op, rep: ' n ' });
                }
            }
            endRun();
            mc.forEach(m => { if (m.wm) { m.wm.e = bytes.length; marks.push(m.wm); } }); // unclosed
        }

        pages.forEach((pg, pi) => {
            const c = pg.node.Contents(); let parts = [];
            if (c instanceof P.PDFArray) parts = c.asArray().map(r => get(doc, r)); else if (c) parts = [c];
            const chunks = parts.filter(Boolean).map(streamBytes);
            let len = chunks.reduce((t, x) => t + x.length + 1, 0); const buf = new Uint8Array(len); let off = 0;
            chunks.forEach(x => { buf.set(x, off); off += x.length; buf[off++] = 10; });
            const key = 'p:' + pi; streams[key] = { kind: 'page', page: pi, bytes: buf };
            const res = pg.node.Resources() || doc.context.obj({});
            walk(key, buf, res, { ctm: ID, ca: 1, light: 0, wmMark: null }, pi, 0);
        });

        /* scanned pages: a big picture and no visible text of their own */
        const visText = new Array(N).fill(0);
        runs.forEach(r => { if (!r.hidden && r.text.trim()) visText[r.page] += r.text.length; });
        const scanPx = new Array(N).fill(null); // pixel size of each scanned page's picture
        images.forEach(im => { if (im.cover > 0.6 && visText[im.page] < 40) { scanned[im.page] = true; if (!scanPx[im.page] || im.w > scanPx[im.page].w) scanPx[im.page] = { w: im.w, h: im.h }; } });

        /* ---------- group into candidates ---------- */
        const cands = []; let cid = 0;
        const pagesOf = occ => [...new Set(occ.map(o => o.page))];
        const rep = n => n >= 2 && n >= Math.ceil(N * 0.6);
        const add = c => { c.id = 'c' + (++cid); c.pages = pagesOf(c.occ).length; cands.push(c); return c; };
        const clip = t => { t = t.replace(/\s+/g, ' ').trim(); return t.length > 48 ? t.slice(0, 46) + '…' : t; };

        // 1. explicit watermark blocks (Acrobat/Word artifacts, layers, watermark forms)
        const markGroups = new Map();
        marks.forEach(m => { const label = clip(m.texts.join(' ')) || (m.imgs ? 'picture' : ''); const k = m.why + '|' + label + '|' + (m.key.startsWith('x:') ? m.key : ''); if (!markGroups.has(k)) markGroups.set(k, { why: m.why, label, occ: [] }); const g = markGroups.get(k);
            if (m.cuts) m.cuts.forEach(c => g.occ.push({ key: m.key, s: c.s, e: c.e, op: c.op, rep: c.rep, page: m.page }));
            else g.occ.push({ key: m.key, s: m.s, e: m.e, page: m.page }); });
        markGroups.forEach(g => add({ kind: 'mark', title: g.label ? (g.label === 'picture' ? 'Picture watermark' : 'Text "' + g.label + '"') : 'Watermark', why: [g.why], strong: true, occ: g.occ }));

        // 2. text runs not inside a watermark block
        const textGroups = new Map();
        runs.forEach(r => {
            if (r.wm || r.hidden) return;
            const t = r.text.replace(/\s+/g, ' ').trim(); if (!t) return;
            const k = t.toLowerCase() + '|' + r.fid;
            if (!textGroups.has(k)) textGroups.set(k, { r, t, occ: [] });
            const g = textGroups.get(k); r.ops.forEach(op => g.occ.push({ key: r.key, s: op.s, e: op.e, op: op.op, page: r.page }));
        });
        textGroups.forEach(g => {
            const r = g.r, np = pagesOf(g.occ).length, why = [];
            let score = 0;
            const tilt = r.angle % 90; const tilted = tilt >= 8 && tilt <= 82;
            if (tilted && r.size >= 18) { why.push('tilted ' + r.angle + '°'); score += 2; }
            if (r.alpha < 0.95) { why.push('see-through'); score += 2; }
            if (r.light >= 0.45 && r.size >= 24) { why.push('light colour'); score += 1; }
            if (r.size >= 48) { why.push('very large text'); score += 1; }
            if (BRAND.test(g.t)) { why.push('app or trial branding'); score += 3; }
            else if (WORDS.test(g.t)) { why.push('watermark wording'); score += 2; }
            if (rep(np)) { why.push('on ' + (np === N ? 'every page' : np + ' of ' + N + ' pages')); score += 1; }
            if (score < 2) return;
            // a long block of body text with only one weak signal is never a watermark
            if (g.t.length > 120 && score < 4) return;
            add({ kind: 'text', title: 'Text "' + clip(g.t) + '"', why, strong: score >= 4 || (score >= 3 && (tilted || r.alpha < 0.95)), size: r.size, occ: g.occ });
        });

        // 3. pictures
        const imgGroups = new Map();
        images.forEach(im => { if (im.wm) return; const k = im.ref; if (!imgGroups.has(k)) imgGroups.set(k, { im, occ: [] }); imgGroups.get(k).occ.push({ key: im.key, s: im.s, e: im.e, page: im.page }); });
        imgGroups.forEach(g => {
            const im = g.im, np = pagesOf(g.occ).length, why = []; let score = 0;
            if (im.cover > 0.6 && !(im.alpha < 0.95)) return; // the page itself (a scan or background)
            if (im.alpha < 0.95) { why.push('see-through'); score += 2; }
            if (rep(np)) { why.push('on ' + (np === N ? 'every page' : np + ' of ' + N + ' pages')); score += 2; }
            const t = im.angle % 90; if (t >= 8 && t <= 82) { why.push('tilted'); score += 1; }
            if (score < 2) return;
            add({ kind: 'image', title: (im.cover < 0.05 ? 'Small logo/picture' : 'Picture') + ' ' + im.w + '×' + im.h, why, strong: im.alpha < 0.95 && score >= 3, occ: g.occ, cover: im.cover });
        });

        // 4. faded drawings repeated on pages (text turned into shapes)
        const blkGroups = new Map();
        blocks.forEach(b => { if (b.wm || b.alpha >= 0.95) return; if (!blkGroups.has(b.h)) blkGroups.set(b.h, []); blkGroups.get(b.h).push({ key: b.key, s: b.s, e: b.e, page: b.page }); });
        blkGroups.forEach(occ => { const np = pagesOf(occ).length; if (np < Math.min(2, N)) return; add({ kind: 'shape', title: 'See-through drawing', why: ['see-through', 'on ' + (np === N ? 'every page' : np + ' of ' + N + ' pages')], strong: rep(np), occ }); });

        // 5. annotations
        const annGroups = new Map();
        pages.forEach((pg, pi) => {
            const an = dval(doc, pg.node, 'Annots'); if (!(an instanceof P.PDFArray)) return;
            an.asArray().forEach((r, ai) => {
                const a = get(doc, r); if (!(a instanceof P.PDFDict)) return;
                const sub = nameOf(dval(doc, a, 'Subtype'));
                if (!/^(Watermark|Stamp|FreeText)$/.test(sub)) return;
                const txt = clip(strOf(dval(doc, a, 'Contents')) || strOf(dval(doc, a, 'Name')) || nameOf(dval(doc, a, 'Name')));
                const k = sub + '|' + txt;
                if (!annGroups.has(k)) annGroups.set(k, { sub, txt, occ: [] });
                annGroups.get(k).occ.push({ page: pi, annot: r instanceof P.PDFRef ? refKey(r) : 'i' + ai });
            });
        });
        annGroups.forEach(g => {
            const np = pagesOf(g.occ).length;
            if (g.sub === 'Watermark') add({ kind: 'annot', title: 'Watermark note' + (g.txt ? ' "' + g.txt + '"' : ''), why: ['marked as a watermark'], strong: true, occ: g.occ });
            else if (g.sub === 'Stamp') add({ kind: 'annot', title: 'Stamp' + (g.txt ? ' "' + g.txt + '"' : ''), why: ['stamp added on top', rep(np) ? 'on ' + (np === N ? 'every page' : np + ' pages') : 'on ' + np + ' page' + (np > 1 ? 's' : '')], strong: rep(np) && WORDS.test(g.txt), occ: g.occ });
            else if (rep(np) && WORDS.test(g.txt)) add({ kind: 'annot', title: 'Text box "' + g.txt + '"', why: ['on ' + np + ' pages', 'watermark wording'], strong: false, occ: g.occ });
        });

        // the same words drawn in two shades (tiled watermarks) read as one item
        for (let i = 0; i < cands.length; i++) for (let j = cands.length - 1; j > i; j--) {
            const a = cands[i], b = cands[j];
            if (a.kind === b.kind && a.title === b.title && a.kind !== 'annot') { a.occ = a.occ.concat(b.occ); b.why.forEach(w => { if (!a.why.includes(w)) a.why.push(w); }); a.strong = a.strong || b.strong; a.pages = pagesOf(a.occ).length; cands.splice(j, 1); }
        }
        cands.forEach(c => { c.on = c.strong; });
        cands.sort((a, b) => (b.strong - a.strong) || (b.pages - a.pages));
        return { N, scanned, scanPx, scannedCount: scanned.filter(Boolean).length, cands, runs, streams, formPages: formSeen };
    }

    /* typed text: find it in every run (watermark text is often split up) */
    function findText(an, query) {
        const norm = s => s.toLowerCase().replace(/\s+/g, '');
        const q = norm(query); if (q.length < 2) return null;
        const occ = [];
        an.runs.forEach(r => {
            if (r.hidden) return;
            // map normalized positions back to ops
            let flat = '', owner = [];
            r.ops.forEach((op, k) => { for (const ch of op.t) { if (/\s/.test(ch)) continue; flat += ch.toLowerCase(); owner.push(k); } });
            let from = 0, at;
            while ((at = flat.indexOf(q, from)) >= 0) {
                const used = new Set(owner.slice(at, at + q.length));
                used.forEach(k => { const op = r.ops[k]; occ.push({ key: r.key, s: op.s, e: op.e, op: op.op, page: r.page }); });
                from = at + q.length;
            }
        });
        if (!occ.length) return null;
        const seen = new Set(), uniq = occ.filter(o => { const k = o.key + ':' + o.s; if (seen.has(k)) return false; seen.add(k); return true; });
        const pages = new Set(uniq.map(o => o.page)).size;
        return { id: 'q' + Date.now().toString(36), kind: 'typed', title: 'Text "' + query.trim().slice(0, 46) + '"', why: ['the text you typed', 'found on ' + pages + ' page' + (pages > 1 ? 's' : '')], strong: true, on: true, occ: uniq, pages };
    }

    /* ---------- removal ---------- */
    async function apply(bytes, an, ids) {
        const P = L();
        const doc = await P.PDFDocument.load(bytes, { updateMetadata: false });
        const pages = doc.getPages();
        const cut = new Map(), annCut = new Map();
        an.cands.filter(c => ids.has(c.id)).forEach(c => c.occ.forEach(o => {
            if (o.annot !== undefined) { if (!annCut.has(o.page)) annCut.set(o.page, new Set()); annCut.get(o.page).add(o.annot); return; }
            if (!cut.has(o.key)) cut.set(o.key, []);
            cut.get(o.key).push(o);
        }));
        const enc = new TextEncoder();
        cut.forEach((list, key) => {
            const st = an.streams[key]; if (!st) return;
            const b = st.bytes; list.sort((x, y) => x.s - y.s || y.e - x.e);
            const parts = []; let pos = 0;
            list.forEach(o => {
                if (o.e <= pos) return; // inside a range already cut
                const s = Math.max(o.s, pos);
                parts.push(b.subarray(pos, s));
                // ' and " also move to the next line: keep that move
                parts.push(enc.encode(o.rep || (o.op === "'" || o.op === '"' ? ' T* ' : ' ')));
                pos = o.e;
            });
            parts.push(b.subarray(pos));
            const len = parts.reduce((t, p) => t + p.length, 0), out = new Uint8Array(len); let off = 0;
            parts.forEach(p => { out.set(p, off); off += p.length; });
            if (st.kind === 'page') {
                const pg = pages[st.page], s = doc.context.flateStream(out);
                pg.node.set(P.PDFName.of('Contents'), doc.context.register(s));
            } else {
                const old = doc.context.lookup(st.ref), dict = {};
                old.dict.entries().forEach(([k, v]) => { const n = k.asString().slice(1); if (!/^(Filter|DecodeParms|Length|PieceInfo)$/.test(n)) dict[n] = v; });
                doc.context.assign(st.ref, doc.context.flateStream(out, dict));
            }
        });
        annCut.forEach((set, pi) => {
            const pg = pages[pi], an2 = pg.node.lookup(P.PDFName.of('Annots'));
            if (!(an2 instanceof P.PDFArray)) return;
            const keep = an2.asArray().filter((r, ai) => !set.has(r instanceof P.PDFRef ? refKey(r) : 'i' + ai));
            pg.node.set(P.PDFName.of('Annots'), doc.context.obj(keep));
        });
        return doc.save({ useObjectStreams: true });
    }

    root.SIWM = { lex, parseCMap, analyze, findText, apply,
        async load(bytes) { const doc = await L().PDFDocument.load(bytes, { updateMetadata: false }); return analyze(bytes, doc); } };
})(typeof window !== 'undefined' ? window : globalThis);
