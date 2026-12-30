/* Digital Tools hub: filter the tool cards as you type.
   Forgiving on purpose: "remove watermark", "watermark remover", "pdf er
   watermark muche", "ওয়াটারমার্ক" and small typos all find the right tool.
   When nothing matches every word, the closest tools are shown instead of an
   empty page, best match first. */
(function () {
    'use strict';
    const q = document.getElementById('hubQ'); if (!q) return;
    const none = document.getElementById('hubNone'), noneText = none.textContent;
    const cards = Array.from(document.querySelectorAll('.tool-card[data-q]'));
    const WORD = /[\p{L}\p{M}\p{N}]+/gu;
    const words = s => (String(s).toLowerCase().normalize('NFC').match(WORD) || []);
    const items = cards.map(c => {
        const nameEl = c.querySelector('.tool-card-name');
        return { c, text: c.dataset.q.toLowerCase().normalize('NFC'), w: new Set(words(c.dataset.q)), name: new Set(words(nameEl ? nameEl.textContent : '')) };
    });

    const STOP = new Set('a an the to for of in on at my me i is and or with from by how best free online tool tools app website site sriparna infotech please need want make do can kivabe kibhabe kibabe kore korbo korte kora er ar ki kon ta ti take chai lagbe dorkar kaise kare karna karein chahiye ka ke se ko hai mein দরকার কিভাবে কীভাবে করুন করব করতে টুল ফ্রি অনলাইন এর কি চাই লাগবে कैसे करें करना चाहिए का की के से को है में टूल फ्री'.split(' '));
    // words that mean the same thing (English, Banglish, Bengali, Hindi)
    const GROUPS = [
        'remove remover removal delete erase eraser clean cleaner clear hatao hatano hatana muche muchun mucho mochon moche rid without মুছুন মোছা মুছে মুছবো সরান হটান हटाएं हटाना हटाओ मिटाएं मिटाना साफ',
        'watermark watermarks wm ওয়াটারমার্ক ওয়াটারমার্ক ওয়াটার জলছাপ वॉटरमार्क वाटरमार्क',
        'pdf pdfs পিডিএফ पीडीएफ',
        'photo photos image images picture pictures pic pics img chobi chhobi chobir ছবি ফটো ছবির फोटो तस्वीर इमेज jpg jpeg png',
        'compress compressor reduce small smaller shrink kb choto chhoto ছোট কমান कम छोटा',
        'password unlock lock locked pass protect পাসওয়ার্ড লক पासवर्ड लॉक',
        'word docx doc ওয়ার্ড वर्ड',
        'sign signature sai shoi সই স্বাক্ষর हस्ताक्षर साइन',
        'passport পাসপোর্ট पासपोर्ट',
        'background bg backdrop ব্যাকগ্রাউন্ড बैकग्राउंड',
        'text ocr lekha likha লেখা টেক্সট टेक्स्ट लिखा',
        'wish wishes greeting greetings card shubhechha subhechha শুভেচ্ছা कार्ड शुभकामना बधाई',
        'cctv camera cam ক্যামেরা सीसीटीवी कैमरा',
        'scan scanner scanned স্ক্যান स्कैन',
        'merge join combine jora jod জোড়া জুড়ুন जोड़ें',
        'transfer send share pathao পাঠান ট্রান্সফার भेजें',
        'resize dimension crop',
        'bill invoice gst বিল बिल',
        'calculator calculate calc hisab hishab হিসাব হিসেব कैलकुलेटर हिसाब',
        'convert converter conversion change bodlan বদলান कन्वर्ट',
        'upscale enhance hd sharp 4k 8k 16k ঝকঝকে',
        'ip network wifi lan router নেটওয়ার্ক',
        'speed internet net নেট स्पीड'
    ].map(g => g.split(' '));
    const SYN = new Map();
    GROUPS.forEach(g => g.forEach(w => { const s = SYN.get(w) || new Set(); g.forEach(x => s.add(x)); SYN.set(w, s); }));
    const stem = w => w.length > 5 ? w.replace(/(ers|er|ing|ed|es|al|s)$/, '') : w.length > 4 ? w.replace(/s$/, '') : w;
    function edit(a, b, max) { // Levenshtein with an early exit
        if (Math.abs(a.length - b.length) > max) return max + 1;
        let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
        for (let i = 1; i <= a.length; i++) {
            const cur = [i]; let best = i;
            for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (cur[j] < best) best = cur[j]; }
            if (best > max) return max + 1; prev = cur;
        }
        return prev[b.length];
    }
    function alts(t) {
        const out = new Set([t, stem(t)]);
        [t, stem(t)].forEach(x => { const s = SYN.get(x); if (s) s.forEach(y => out.add(y)); });
        return [...out].filter(Boolean);
    }
    // 2 = word found, 1 = found by spelling tolerance or inside a longer word, 0 = not found
    function hit(it, list, raw) {
        for (const a of list) { if (it.w.has(a)) return 2; }
        for (const a of list) { if (a.length >= 3) for (const w of it.w) if (w.startsWith(a)) return 2; }
        for (const a of list) { if (a.length >= 4 && it.text.indexOf(a) >= 0) return 1; }
        if (raw.length >= 4 && /^[a-z]+$/.test(raw)) { const max = raw.length >= 7 ? 2 : 1; for (const w of it.w) if (w.length >= 3 && edit(raw, w, max) <= max) return 1; }
        return 0;
    }
    function run() {
        const toks = words(q.value).filter(w => !STOP.has(w));
        const empty = !q.value.trim();
        const rec = document.getElementById('hubRecent'); if (rec) rec.classList.toggle('searching', toks.length > 0);
        const sections = document.querySelectorAll('.hub-cat .tools-grid, .hub-bn .tools-grid');
        if (!toks.length) {
            items.forEach(it => { it.c.hidden = false; it.c.style.order = ''; it.c.classList.add('in'); });
            sections.forEach(g => { const s = g.closest('section'); if (s) s.hidden = false; });
            none.hidden = true; none.textContent = noneText; if (!empty) none.hidden = true; return;
        }
        const lists = toks.map(alts);
        let best = 0;
        items.forEach(it => {
            let all = true, score = 0;
            lists.forEach((l, k) => { const h = hit(it, l, toks[k]); if (!h) all = false; score += h; if (h && l.some(a => it.name.has(a))) score += 2; });
            it.all = all; it.score = score; if (score > best) best = score;
        });
        const exact = items.some(it => it.all);
        let shown = 0;
        items.forEach(it => {
            const ok = exact ? it.all : best > 0 && it.score >= Math.max(2, best - 1);
            it.c.hidden = !ok; it.c.style.order = ok ? String(100 - it.score) : '';
            if (ok) { shown++; it.c.classList.add('in'); }
        });
        sections.forEach(g => { const s = g.closest('section'); if (s) s.hidden = !g.querySelector('.tool-card:not([hidden])'); });
        if (shown && !exact) { none.hidden = false; none.textContent = 'No tool matches every word. These are the closest:'; }
        else { none.hidden = shown > 0; none.textContent = noneText; }
    }
    /* Recently used: copies of the matching cards, newest first. The list is
       written by common.js when a tool page opens and stays in this browser. */
    (function recent() {
        const sec = document.getElementById('hubRecent'), grid = document.getElementById('hubRecentGrid'), clear = document.getElementById('hubRecentClear');
        if (!sec) return;
        let list = []; try { list = JSON.parse(localStorage.getItem('si_recent') || '[]'); } catch (e) {}
        if (!Array.isArray(list)) return;
        list.slice(0, 4).forEach(path => {
            const src = cards.find(c => c.getAttribute('href') === path); if (!src) return;
            const c = src.cloneNode(true); c.removeAttribute('data-q'); c.classList.add('in');
            c.querySelectorAll('.c-desc, .t-open, .c-tag, .t-unique, .t-online').forEach(x => x.remove());
            grid.appendChild(c);
        });
        sec.hidden = !grid.children.length;
        clear.addEventListener('click', () => { try { localStorage.removeItem('si_recent'); } catch (e) {} sec.hidden = true; q.focus({ preventScroll: true }); });
    })();

    /* Category bar: mark the section on screen; a tap during a search clears it
       first, because the section it points to may be filtered out. */
    const chips = Array.from(document.querySelectorAll('.t-catchip'));
    const mark = id => chips.forEach(c => {
        const on = c.getAttribute('href') === '#' + id;
        if (on && !c.classList.contains('on')) { const n = c.parentElement; if (n.scrollWidth > n.clientWidth) n.scrollTo({ left: c.offsetLeft - n.offsetLeft - 16, behavior: 'smooth' }); }
        c.classList.toggle('on', on); if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    });
    chips.forEach(c => c.addEventListener('click', () => { if (q.value) { q.value = ''; run(); } }));
    if ('IntersectionObserver' in window) {
        const seen = new Set();
        const io = new IntersectionObserver(es => {
            es.forEach(e => { if (e.isIntersecting) seen.add(e.target.id); else seen.delete(e.target.id); });
            const cur = chips.map(c => c.getAttribute('href').slice(1)).find(id => seen.has(id));
            mark(cur || '');
        }, { rootMargin: '-160px 0px -60% 0px' });
        document.querySelectorAll('.hub-cat').forEach(s => io.observe(s));
    }

    q.addEventListener('input', run);
    if (q.value) run();
})();
