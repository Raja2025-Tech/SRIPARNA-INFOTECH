(function () {
    'use strict';
    const { $, copy, esc, persist, words } = window.SIT;
    const form = $('#nwForm'); if (!form) return;
    const BN = 'শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চোদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ কুড়ি একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আঠাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই'.split(' ');
    const HI = 'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानबे बानबे तिरानबे चौरानबे पंचानबे छियानबे सत्तानबे अट्ठानबे निन्यानबे'.split(' ');
    const U = { bn: { list: BN, h: 'শত', th: 'হাজার', l: 'লক্ষ', cr: 'কোটি', cur: 'টাকা', p: 'পয়সা', only: 'মাত্র', and: '' }, hi: { list: HI, h: 'सौ', th: 'हज़ार', l: 'लाख', cr: 'करोड़', cur: 'रुपये', p: 'पैसे', only: 'मात्र', and: 'और' } };
    function indic(n, u) {
        if (n === 0) return u.list[0];
        const out = [], cr = Math.floor(n / 1e7); if (cr) out.push((cr > 99 ? indic(cr, u) : u.list[cr]) + ' ' + u.cr); n %= 1e7;
        [[1e5, u.l], [1e3, u.th], [100, u.h]].forEach(([d, w]) => { const q = Math.floor(n / d); if (q) out.push(u.list[q] + ' ' + w); n %= d; });
        if (n) out.push(u.list[n]); return out.join(' ');
    }
    const enS = 'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' '), enT = ' Ten Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');
    const two = n => n < 20 ? enS[n] : enT[Math.floor(n / 10)] + (n % 10 ? '-' + enS[n % 10] : '');
    const three = n => (n >= 100 ? enS[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' : '') : '') + (n % 100 || n < 100 ? two(n % 100) : '');
    function intl(n) { if (!n) return 'Zero'; const g = ['', ' Thousand', ' Million', ' Billion', ' Trillion'], out = []; let i = 0; while (n) { const c = n % 1000; if (c) out.unshift(three(c) + g[i]); n = Math.floor(n / 1000); i++; } return out.join(' '); }
    const digits = (s, set) => s.replace(/\d/g, d => set[+d]);
    const BD = '০১২৩৪৫৬৭৮৯', HD = '०१२३४५६७८९';
    function run() {
        const raw = String(form.elements.n.value).replace(/[,\s₹]/g, ''); const out = $('#nwOut');
        if (!/^\d{1,15}(\.\d{0,2})?$/.test(raw)) { out.innerHTML = '<p class="t-note">Type an amount such as 125050.75 (up to 15 digits).</p>'; return; }
        const n = Math.floor(+raw), p = Math.round((+raw - n) * 100), cur = form.elements.cur.checked;
        const lakhFmt = n.toLocaleString('en-IN') + (raw.includes('.') ? '.' + String(p).padStart(2, '0') : '');
        const rows = [
            ['English (Indian, lakh–crore)', cur ? words(+raw) : (function () { const w = words(n); return w.replace(/^Rupees /, '').replace(/ Only$/, ''); })()],
            ['English (international, million)', intl(n) + (cur ? (p ? ' Rupees and ' + two(p) + ' Paise' : ' Rupees') + ' Only' : (p ? ' point ' + String(p).padStart(2, '0').split('').map(d => enS[+d]).join(' ') : ''))],
            ['বাংলা', indic(n, U.bn) + (cur ? ' ' + U.bn.cur + (p ? ' ' + BN[p] + ' ' + U.bn.p : '') + ' ' + U.bn.only : '')],
            ['हिन्दी', indic(n, U.hi) + (cur ? ' ' + U.hi.cur + (p ? ' ' + U.hi.and + ' ' + HI[p] + ' ' + U.hi.p : '') + ' ' + U.hi.only : '')],
            ['Indian format', (cur ? '₹ ' : '') + lakhFmt], ['বাংলা অঙ্কে', digits(lakhFmt, BD)], ['हिन्दी अंकों में', digits(lakhFmt, HD)]
        ];
        out.innerHTML = rows.map(([l, v]) => '<div class="cp-code nw-row"><span>' + esc(l) + '</span><code>' + esc(v) + '</code><button type="button" class="t-btn" data-copy="' + esc(v) + '" aria-label="Copy ' + esc(l) + '"><i class="fa-solid fa-copy" aria-hidden="true"></i></button></div>').join('');
    }
    $('#nwOut').addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy, b); });
    persist(form, 'num2words'); form.addEventListener('input', run); run();
})();
