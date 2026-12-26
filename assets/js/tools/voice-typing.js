(function () {
    'use strict';
    const { $, copy, download, esc } = window.SIT;
    const ta = $('#vtText'); if (!ta) return;
    try { ta.value = localStorage.getItem('sit:voice') || ''; } catch (e) {}
    const save = () => { try { localStorage.setItem('sit:voice', ta.value); } catch (e) {} };
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null, on = false, base = '';
    const msg = (t, c) => { const m = $('#vtMsg'); m.className = c || 't-note'; m.textContent = t; };
    const PUNCT = { en: [[/\s?\b(comma)\b/gi, ','], [/\s?\b(full stop|period)\b/gi, '.'], [/\s?\b(question mark)\b/gi, '?'], [/\b(new line)\b\s?/gi, '\n']], bn: [[/\s?কমা/g, ','], [/\s?দাঁড়ি/g, '।'], [/\s?প্রশ্নবোধক চিহ্ন/g, '?'], [/নতুন লাইন\s?/g, '\n']], hi: [[/\s?अल्पविराम/g, ','], [/\s?पूर्ण विराम/g, '।'], [/\s?प्रश्नवाचक चिह्न/g, '?'], [/नई लाइन\s?/g, '\n']] };
    const fix = (t, l) => (PUNCT[l.slice(0, 2)] || []).reduce((s, [re, r]) => s.replace(re, r), t);
    if (!SR) { $('#vtMic').disabled = true; msg('Voice typing needs Chrome or Edge on Android or a computer, or Safari on iPhone. On a phone you can also tap the mic on your keyboard.', 't-warn'); }
    /* Android Chrome repeats earlier words in "continuous" mode, so there we
       listen one phrase at a time and start again by ourselves until Stop. */
    const android = /Android/i.test(navigator.userAgent);
    let want = false, fatal = false;
    const btnOff = () => { $('#vtMic').classList.remove('primary'); $('#vtMic').innerHTML = '<i class="fa-solid fa-microphone" aria-hidden="true"></i> Start speaking'; };
    function session() {
        rec = new SR(); rec.lang = $('#vtLang').value; rec.continuous = !android; rec.interimResults = true; base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
        rec.onresult = e => { let fin = '', tmp = ''; for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) fin += r[0].transcript.trim() + ' '; else tmp += r[0].transcript; } ta.value = base + fix(fin, rec.lang) + tmp; save(); };
        rec.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; fatal = true; msg(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone permission was refused. Allow it in the address bar and try again.' : e.error === 'network' ? 'Voice typing needs the internet (the browser sends audio to its speech service).' : 'Stopped: ' + e.error, 't-warn'); };
        rec.onend = () => { base = ta.value; if (want && !fatal) { try { session(); return; } catch (er) {} } on = false; want = false; btnOff(); };
        rec.start();
    }
    $('#vtMic').addEventListener('click', () => {
        if (on) { want = false; rec && rec.stop(); return; }
        want = true; fatal = false; on = true;
        try { session(); } catch (e) { on = want = false; return msg('Could not start voice typing: ' + e.message, 't-warn'); }
        $('#vtMic').classList.add('primary'); $('#vtMic').innerHTML = '<i class="fa-solid fa-stop" aria-hidden="true"></i> Stop'; msg('Listening… speak clearly. Say "comma", "full stop" or "new line" (কমা, দাঁড়ি, নতুন লাইন) for punctuation.', 't-ok');
    });
    // read aloud
    let voices = []; const fillV = () => { voices = speechSynthesis.getVoices(); const l = $('#vtLang').value.slice(0, 2); const list = voices.filter(v => v.lang.startsWith(l)); $('#vtVoice').innerHTML = (list.length ? list : voices).map(v => '<option value="' + esc(v.name) + '">' + esc(v.name + ' (' + v.lang + ')') + '</option>').join('') || '<option>Default</option>'; $('#vtNoVoice').hidden = !!list.length || !voices.length; };
    if ('speechSynthesis' in window) { fillV(); speechSynthesis.onvoiceschanged = fillV; } else $('#vtSpeak').disabled = true;
    $('#vtLang').addEventListener('change', () => { if (window.speechSynthesis) fillV(); });
    $('#vtSpeak').addEventListener('click', () => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(ta.value || 'Type or speak something first.'); const v = voices.find(x => x.name === $('#vtVoice').value); if (v) u.voice = v; u.lang = v ? v.lang : $('#vtLang').value; u.rate = +$('#vtRate').value; speechSynthesis.speak(u); });
    $('#vtStop').addEventListener('click', () => window.speechSynthesis && speechSynthesis.cancel());
    $('#vtCopy').addEventListener('click', e => copy(ta.value, e.currentTarget));
    $('#vtSave').addEventListener('click', () => download(new Blob([ta.value], { type: 'text/plain;charset=utf-8' }), 'voice-typing.txt'));
    $('#vtWa').addEventListener('click', () => window.open('https://wa.me/?text=' + encodeURIComponent(ta.value), '_blank', 'noopener'));
    $('#vtClear').addEventListener('click', () => { ta.value = ''; base = ''; save(); });
    ta.addEventListener('input', save);
})();
