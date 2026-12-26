(function () {
    'use strict';
    const { $ } = window.SIT;
    if (!$('#spBox')) return;
    let ac = null, nodes = [], vol = null;
    const ctx = () => { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); vol = ac.createGain(); vol.connect(ac.destination); } vol.gain.value = +$('#spVol').value / 100; return ac; };
    function stop() { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); nodes = []; $('#spNow').textContent = ''; $('#spNow').hidden = true; }
    function tone(freq, pan, secs, type) {
        const a = ctx(), o = a.createOscillator(), g = a.createGain(), p = a.createStereoPanner ? a.createStereoPanner() : null;
        o.type = type || 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(0, a.currentTime); g.gain.linearRampToValueAtTime(0.5, a.currentTime + 0.03);
        if (secs) g.gain.setValueAtTime(0.5, a.currentTime + secs - 0.05), g.gain.linearRampToValueAtTime(0, a.currentTime + secs);
        if (p) { p.pan.value = pan; o.connect(g).connect(p).connect(vol); } else o.connect(g).connect(vol);
        o.start(); if (secs) o.stop(a.currentTime + secs); nodes.push(o); return o;
    }
    const say = t => { $('#spNow').textContent = t; $('#spNow').hidden = !t; };
    const A = {
        left: () => { stop(); tone(440, -1, 2); say('Left speaker only'); }, right: () => { stop(); tone(440, 1, 2); say('Right speaker only'); },
        both: () => { stop(); tone(440, 0, 2); say('Both speakers'); },
        alt: () => { stop(); [0, 1, 2, 3].forEach(i => setTimeout(() => tone(523, i % 2 ? 1 : -1, 0.5), i * 600)); say('Left, right, left, right'); },
        bass: () => { stop(); tone(60, 0, 3); say('Bass 60 Hz — a deep hum; small laptop speakers may not play it'); },
        mid: () => { stop(); tone(1000, 0, 2); say('1 kHz reference tone'); },
        treble: () => { stop(); tone(8000, 0, 2); say('Treble 8 kHz — a thin, high whistle'); },
        sweep: () => { stop(); const a = ctx(), o = tone(20, 0, 12); o.frequency.setValueAtTime(20, a.currentTime); o.frequency.exponentialRampToValueAtTime(18000, a.currentTime + 12); say('Sweep 20 Hz → 18 kHz — listen for rattles and buzzing; note where you stop hearing it'); },
        noise: () => { stop(); const a = ctx(), len = a.sampleRate * 3, b = a.createBuffer(2, len, a.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; } } const s = a.createBufferSource(); s.buffer = b; s.connect(vol); s.start(); nodes.push(s); say('Pink noise — both sides should sound the same'); },
        phase: () => { stop(); const a = ctx(), o1 = a.createOscillator(), o2 = a.createOscillator(), m = a.createChannelMerger(2), inv = a.createGain(); o1.frequency.value = o2.frequency.value = 120; inv.gain.value = -1; o1.connect(m, 0, 0); o2.connect(inv).connect(m, 0, 1); m.connect(vol); o1.start(); o2.start(); o1.stop(a.currentTime + 3); o2.stop(a.currentTime + 3); nodes.push(o1, o2); say('Out-of-phase 120 Hz — should sound thinner than the normal bass test; if it sounds fuller, a speaker wire is reversed'); }
    };
    document.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('click', () => A[b.dataset.sp]()));
    $('#spStop').addEventListener('click', stop);
    $('#spVol').addEventListener('input', () => { if (vol) vol.gain.value = +$('#spVol').value / 100; });
})();
