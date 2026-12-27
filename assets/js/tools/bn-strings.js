/* Bengali tool pages (/bn/tools/...): translate the messages the shared tool
   scripts write at run time (status lines, results, errors), so the English
   scripts can stay as they are. The page markup itself is already in Bengali.
   Only runs on pages whose <html lang> starts with "bn". Exact strings first,
   then patterns; anything not listed stays in English. Text the visitor typed
   or the tool produced (textarea, inputs, file names) is never touched. */
(function () {
    'use strict';
    if (!/^bn/i.test(document.documentElement.lang)) return;
    const bnNum = s => String(s);   // digits stay Western: matches KB/px/mm the forms use
    const EXACT = {
        // shared
        'This file could not be opened as a picture. Try a JPG or PNG.': 'এই ফাইলটা ছবি হিসেবে খোলা গেল না। JPG বা PNG দিয়ে চেষ্টা করুন।',
        'Copied': 'কপি হয়েছে',
        'Your page is ready.': 'আপনার পেজ তৈরি।',
        'Open to print / save PDF': 'প্রিন্ট / PDF সেভ করতে খুলুন',
        'Download': 'ডাউনলোড',
        'Download PDF': 'PDF ডাউনলোড',
        'Working…': 'তৈরি হচ্ছে…',
        'Opening…': 'খোলা হচ্ছে…',
        'over target': 'সীমার বেশি',
        'pixels': 'পিক্সেল',
        // image compressor
        'Files are not smaller — try a lower quality or a smaller size.': 'ফাইল ছোট হয়নি — কোয়ালিটি বা পিক্সেল সাইজ কমিয়ে চেষ্টা করুন।',
        // passport photo
        'Please choose a photo.': 'একটা ছবি বেছে নিন।',
        'Could not find the face automatically. Drag and zoom by hand.': 'মুখ নিজে থেকে খুঁজে পাওয়া গেল না। আঙুল দিয়ে টেনে ও জুম করে বসান।',
        'Finding the person in the photo… (first time takes a few seconds)': 'ছবিতে মানুষটিকে খোঁজা হচ্ছে… (প্রথমবার কয়েক সেকেন্ড লাগে)',
        'Removing the plain background…': 'সাদামাটা দেওয়ালের ব্যাকগ্রাউন্ড সরানো হচ্ছে…',
        'Background changed. Check the edges around hair and shoulders.': 'ব্যাকগ্রাউন্ড বদলানো হয়েছে। চুল আর কাঁধের ধারগুলো একবার দেখে নিন।',
        'Automatic cut-out is not available on this device, so the plain-wall method was used. It works best with a photo taken against a plain wall.': 'এই ফোনে অটোমেটিক কাট-আউট চলছে না, তাই দেওয়াল-পদ্ধতি ব্যবহার হয়েছে। সাদামাটা দেওয়ালের সামনে তোলা ছবিতে এটা সবচেয়ে ভালো কাজ করে।',
        'Print the PDF at 100% / Actual size, not "Fit to page", so each photo is the right size.': 'PDF প্রিন্ট করুন 100% / "Actual size"-এ, "Fit to page"-এ নয় — তবেই প্রতিটা ছবি ঠিক মাপের হবে।',
        // exam photo
        'Paste the line about photo or signature size from your notice first.': 'আগে নোটিস থেকে ছবি বা সইয়ের মাপের লাইনটা পেস্ট করুন।',
        'Could not find sizes in that text. Enter them in the boxes below.': 'লেখাটায় মাপ খুঁজে পাওয়া গেল না। নিচের ঘরগুলোয় নিজে লিখে দিন।',
        'Bank exam sizes as in recent IBPS-style notices. Always check your own notice.': 'সাম্প্রতিক IBPS-ধাঁচের ব্যাংক পরীক্ষার নোটিসের মাপ। নিজের নোটিসের সঙ্গে অবশ্যই মিলিয়ে নিন।',
        'Physical size; pixels are worked out at the DPI shown.': 'আসল মাপ; পিক্সেল হিসাব হয় দেখানো DPI অনুযায়ী।',
        'Choose a photo first.': 'আগে একটা ছবি বেছে নিন।',
        'Could not find the signature. Crop it by hand.': 'সইটা খুঁজে পাওয়া গেল না। হাতে ক্রপ করে নিন।',
        'Signature cleaned: white paper, dark ink': 'সই পরিষ্কার হয়েছে: সাদা কাগজ, গাঢ় কালি',
        'Tip: turn on "Clean up signature" for a sharper result': 'টিপস: আরও পরিষ্কার সইয়ের জন্য "সই পরিষ্কার করুন" চালু করুন',
        'Matches the rule. Download and upload it to your form.': 'নিয়মের সঙ্গে মিলেছে। ডাউনলোড করে ফর্মে আপলোড করুন।',
        'Even at the lowest quality this is above the limit. Use smaller pixel dimensions or check the rule.': 'সবচেয়ে কম কোয়ালিটিতেও সীমার বেশি হচ্ছে। পিক্সেল মাপ কমান বা নিয়মটা আবার দেখুন।',
        'PNG size cannot be adjusted by quality. Choose JPG unless the form asks for PNG.': 'PNG-র সাইজ কোয়ালিটি দিয়ে কমানো যায় না। ফর্মে PNG না চাইলে JPG বেছে নিন।',
        'Could not reach the exact range. Check the KB values from your notice.': 'ঠিক ওই সীমার মধ্যে আনা গেল না। নোটিসের KB মাপটা আবার দেখুন।',
        'The picture was very small, so the file was padded with blank data to reach the minimum KB. The picture itself is unchanged.': 'ছবিটা খুব ছোট ছিল, তাই সর্বনিম্ন KB-তে পৌঁছাতে ফাইলে ফাঁকা ডেটা যোগ করা হয়েছে। ছবি একটুও বদলায়নি।',
        'Found': 'পাওয়া গেছে',
        // image to text
        'Only the first 30 pages were added.': 'শুধু প্রথম ৩০টা পাতা যোগ হয়েছে।',
        'Done. Check names and numbers once before using the text.': 'হয়ে গেছে। ব্যবহারের আগে নাম আর সংখ্যাগুলো একবার মিলিয়ে নিন।',
        'Done, but some words may be wrong. Check the text carefully.': 'হয়ে গেছে, তবে কিছু শব্দ ভুল হতে পারে। লেখাটা ভালো করে দেখে নিন।',
        'Done, but the picture is hard to read. A sharper, straighter photo in good light gives much better results.': 'হয়ে গেছে, তবে ছবিটা পড়া কঠিন। ভালো আলোয় সোজা করে তোলা পরিষ্কার ছবিতে অনেক ভালো ফল পাবেন।',
        // pdf unlock / pdf open
        'Please choose a PDF file.': 'একটা PDF ফাইল বেছে নিন।',
        'Done. The new copy opens without a password. Keep it safe, since anyone can now open it.': 'হয়ে গেছে। নতুন কপি পাসওয়ার্ড ছাড়াই খুলবে। সাবধানে রাখুন, কারণ এখন যে কেউ এটা খুলতে পারবে।',
        'That password is not right. Check capital letters and try again. Bank statements often use your date of birth or the first letters of your name with a number.': 'পাসওয়ার্ড ঠিক নয়। বড় হাতের অক্ষর মিলিয়ে আবার চেষ্টা করুন। ব্যাংক স্টেটমেন্টে প্রায়ই জন্মতারিখ, বা নামের প্রথম কয়েকটা অক্ষর আর সংখ্যা থাকে।',
        'This PDF asks for a password to open. Type it below.': 'এই PDF খুলতে পাসওয়ার্ড লাগে। নিচে লিখুন।',
        'This PDF could not be processed. It may be damaged.': 'এই PDF-টা নিয়ে কাজ করা গেল না। ফাইলটা খারাপ হয়ে থাকতে পারে।',
        'This PDF has no password. Nothing to remove.': 'এই PDF-এ কোনো পাসওয়ার্ড নেই। সরানোর কিছু নেই।',
        'This PDF opens without a password but has restrictions (printing, copying or editing). Press Remove to lift them — no password needed.': 'এই PDF পাসওয়ার্ড ছাড়াই খোলে, কিন্তু প্রিন্ট, কপি বা এডিট আটকানো আছে। "পাসওয়ার্ড সরান" চাপলে সেগুলো খুলে যাবে — পাসওয়ার্ড লাগবে না।',
        'This PDF is locked. Type its password to open it here.': 'এই PDF লক করা। এখানে খুলতে পাসওয়ার্ড লিখুন।',
        'This PDF needs its password to open.': 'এই PDF খুলতে পাসওয়ার্ড লাগবে।',
        'This file could not be opened as a PDF.': 'এই ফাইলটা PDF হিসেবে খোলা গেল না।',
        'Wrong password. Try again.': 'ভুল পাসওয়ার্ড। আবার চেষ্টা করুন।',
        'Open': 'খুলুন',
        'Cancel': 'বাতিল'
    };
    const RULES = [
        [/^Working on (\d+) of (\d+)…$/, (m, a, b) => b + 'টির মধ্যে ' + a + ' নম্বর তৈরি হচ্ছে…'],
        [/^Done\. Saved (.+) \((\d+)% smaller\)\.( PNG ignores the target size\.)?$/, (m, s, p, png) => 'হয়ে গেছে। ' + s + ' বাঁচল (' + p + '% ছোট)।' + (png ? ' PNG-তে টার্গেট সাইজ কাজ করে না।' : '')],
        [/^Done\. Files are not smaller — try a lower quality or a smaller size\.( PNG ignores the target size\.)?$/, (m, png) => 'হয়ে গেছে, কিন্তু ফাইল ছোট হয়নি — কোয়ালিটি বা পিক্সেল সাইজ কমিয়ে চেষ্টা করুন।' + (png ? ' PNG-তে টার্গেট সাইজ কাজ করে না।' : '')],
        [/^Saved: (.+)\.$/, (m, s) => 'সেভ হয়েছে: ' + s + '।'],
        [/^(\d+) × (\d+) px at (\d+) DPI$/, (m, w, h, d) => w + ' × ' + h + ' px, ' + d + ' DPI-তে'],
        [/^(\d+) photos$/, (m, n) => n + 'টা ছবি'],
        [/^on one (.+) sheet$/, (m, s) => 'একটা ' + s + ' শিটে'],
        [/^(\d+) photos per sheet \((\d+) × (\d+)\)\. Print at 100% \/ "Actual size", not "Fit to page"\.$/, (m, n, c, r) => 'এক শিটে ' + n + 'টা ছবি (' + c + ' × ' + r + ')। 100% / "Actual size"-এ প্রিন্ট করুন, "Fit to page"-এ নয়।'],
        [/^Size: (\d+) × (\d+) pixels$/, (m, w, h) => 'মাপ: ' + w + ' × ' + h + ' পিক্সেল'],
        [/^File: (.+) \(needs (\d+)–(\d+) KB\)$/, (m, s, a, b) => 'ফাইল: ' + s + ' (চাই ' + a + '–' + b + ' KB)'],
        [/^File: (.+) \(needs up to (\d+) KB\)$/, (m, s, b) => 'ফাইল: ' + s + ' (চাই ' + b + ' KB পর্যন্ত)'],
        [/^Format: (.+)$/, (m, f) => 'ফরম্যাট: ' + f],
        [/^file size \((\d+)–(\d+) KB asked\)$/, (m, a, b) => 'ফাইল সাইজ (চাওয়া ' + a + '–' + b + ' KB)'],
        [/^file size \(up to (\d+) KB asked\)$/, (m, b) => 'ফাইল সাইজ (চাওয়া ' + b + ' KB পর্যন্ত)'],
        [/^— check these against your notice\.$/, () => '— নোটিসের সঙ্গে মিলিয়ে নিন।'],
        [/^(.+) — check these against your notice\.$/, (m, f) => f.replace(/\bpixels\b/g, 'পিক্সেল').replace(/\bmin (\d)/g, 'কমপক্ষে $1').replace(/\bmax (\d)/g, 'সর্বোচ্চ $1') + ' — নোটিসের সঙ্গে মিলিয়ে নিন।'],
        [/^Reading PDF page (\d+) of (\d+)…$/, (m, a, b) => 'PDF-এর ' + b + 'টা পাতার মধ্যে ' + a + ' নম্বর পড়া হচ্ছে…'],
        [/^(\d+) pages? ready\. Pick the languages and press Read text\.$/, (m, n) => n + 'টা পাতা তৈরি। ভাষা বেছে "লেখা পড়ুন" চাপুন।'],
        [/^Reading page (\d+) of (\d+)… (\d+)%$/, (m, a, b, p) => b + 'টা পাতার মধ্যে ' + a + ' নম্বর পড়া হচ্ছে… ' + p + '%'],
        [/^Getting the reader ready \(first time downloads about (\d+) MB, then it is quick\)…$/, (m, n) => 'লেখা পড়ার ব্যবস্থা তৈরি হচ্ছে (প্রথমবার প্রায় ' + n + ' MB ডাউনলোড হয়, তারপর তাড়াতাড়ি চলে)…'],
        [/^(\d+) words · reading confidence (\d+)%$/, (m, w, c) => w + 'টা শব্দ · পড়ার নির্ভুলতা ' + c + '%'],
        [/^Could not read the text: (.+)\. Check your internet for the first use, then try again\.$/, (m, e) => 'লেখা পড়া গেল না: ' + e + '। প্রথমবার ব্যবহারের জন্য ইন্টারনেট চালু আছে কিনা দেখে আবার চেষ্টা করুন।'],
        [/^Something went wrong: (.+)$/, (m, e) => 'কিছু একটা গোলমাল হয়েছে: ' + e],
        [/^Could not load (.+)$/, (m, s) => 'লোড করা গেল না: ' + s],
        [/^Page (\d+)$/, (m, n) => 'পাতা ' + n]
    ];
    function tr(s) {
        const t = s.trim(); if (!t || !/[A-Za-z]/.test(t)) return null;
        if (Object.prototype.hasOwnProperty.call(EXACT, t)) return s.replace(t, EXACT[t]);
        for (const [re, fn] of RULES) { const m = t.match(re); if (m) return s.replace(t, fn.apply(null, m)); }
        return null;
    }
    const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1, CODE: 1 };
    function fix(node) {
        if (node.nodeType === 3) { const p = node.parentNode; if (p && !SKIP[p.nodeName]) { const n = tr(node.nodeValue); if (n !== null) node.nodeValue = n; } return; }
        if (node.nodeType !== 1 || SKIP[node.nodeName] || node.closest('#nav, footer')) return;
        ['aria-label', 'title', 'placeholder', 'alt'].forEach(a => { const v = node.getAttribute(a); if (v) { const n = tr(v); if (n !== null) node.setAttribute(a, n); } });
        node.childNodes.forEach(fix);
    }
    const main = document.getElementById('main-content') || document.body;
    fix(main);
    new MutationObserver(list => list.forEach(m => {
        if (m.type === 'characterData') fix(m.target);
        else if (m.type === 'attributes') fix(m.target);
        else m.addedNodes.forEach(fix);
    })).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title', 'placeholder'] });
    ['alert', 'confirm'].forEach(k => { const o = window[k]; if (o) window[k] = msg => o.call(window, tr(String(msg)) || msg); });
    const op = window.prompt; if (op) window.prompt = (msg, d) => op.call(window, tr(String(msg)) || msg, d);
    window.SIT_BN = { tr, num: bnNum };
})();
