(function () {
    'use strict';
    const { $, download, esc } = window.SIT;
    const vid = $('#mcVideo'); if (!vid) return;
    let stream = null, ac = null, an = null, raf = null, rec = null, peak = 0;
    const msg = (t, c) => { const m = $('#mcMsg'); m.className = c || 't-note'; m.innerHTML = t; };
    const ERR = { NotAllowedError: 'Permission was refused. Tap the lock or camera icon in the address bar, allow camera and microphone, and press Start again.', NotFoundError: 'No camera or microphone was found. Check it is plugged in, or that the laptop camera is switched on (some have a key or a slider).', NotReadableError: 'The camera or mic is being used by another app such as Zoom, Meet or WhatsApp. Close it and try again.', OverconstrainedError: 'This device cannot use the chosen setting. Choose another camera.' };
    async function devices() {
        const d = await navigator.mediaDevices.enumerateDevices();
        const fill = (sel, kind, cur) => { sel.innerHTML = d.filter(x => x.kind === kind).map((x, i) => '<option value="' + x.deviceId + '">' + esc(x.label || (kind === 'videoinput' ? 'Camera ' : 'Microphone ') + (i + 1)) + '</option>').join(''); if (cur) sel.value = cur; };
        fill($('#mcCam'), 'videoinput', stream && stream.getVideoTracks()[0] && stream.getVideoTracks()[0].getSettings().deviceId);
        fill($('#mcMic'), 'audioinput', stream && stream.getAudioTracks()[0] && stream.getAudioTracks()[0].getSettings().deviceId);
    }
    async function start() {
        stop(); if (!navigator.mediaDevices) return msg('This browser cannot use the camera. Open the page in Chrome, Edge or Safari over https.', 't-warn');
        const cam = $('#mcCam').value, mic = $('#mcMic').value, want = $('#mcRes').value.split('x').map(Number);
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: $('#mcV').checked ? { deviceId: cam ? { exact: cam } : undefined, width: { ideal: want[0] }, height: { ideal: want[1] } } : false, audio: $('#mcA').checked ? { deviceId: mic ? { exact: mic } : undefined, echoCancellation: false, noiseSuppression: false } : false });
        } catch (e) { return msg(ERR[e.name] || 'Could not start: ' + esc(e.message), 't-warn'); }
        vid.srcObject = stream; await devices();
        const vt = stream.getVideoTracks()[0], at = stream.getAudioTracks()[0];
        if (vt) { const s = vt.getSettings(); $('#mcVinfo').innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + (s.width || '?') + ' × ' + (s.height || '?') + '</b><span>camera resolution</span></div><div class="t-stat"><b>' + Math.round(s.frameRate || 0) + ' fps</b><span>frames per second</span></div></div>' + ((s.height || 0) < 720 ? '<p class="t-note">Below HD. Good light helps a lot; for interviews a 1080p webcam looks much sharper.</p>' : ''); }
        if (at) meter();
        msg('Camera and microphone are working' + (vt ? '' : ' (camera off)') + '. Speak to see the level move.', 't-ok'); $('#mcRec').disabled = !at; $('#mcSnap').disabled = !vt;
    }
    function meter() {
        ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaStreamSource(stream); an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an);
        const buf = new Float32Array(an.fftSize), bar = $('#mcLevel');
        const loop = () => { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const rms = Math.sqrt(s / buf.length), db = 20 * Math.log10(rms || 1e-8), pct = Math.max(0, Math.min(100, (db + 60) / 60 * 100)); peak = Math.max(peak * 0.995, pct);
            bar.style.width = pct + '%'; $('#mcPeak').style.left = peak + '%'; $('#mcDb').textContent = (db < -90 ? '−∞' : db.toFixed(0)) + ' dB' + (pct > 92 ? ' · too loud, may crackle' : pct < 15 ? ' · very quiet' : ''); raf = requestAnimationFrame(loop); };
        loop();
    }
    function stop() { cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (ac) ac.close(); ac = null; }
    $('#mcStart').addEventListener('click', start); $('#mcStop').addEventListener('click', () => { stop(); vid.srcObject = null; msg('Stopped.'); });
    ['mcCam', 'mcMic', 'mcRes'].forEach(id => $('#' + id).addEventListener('change', () => stream && start()));
    $('#mcMirror').addEventListener('change', e => vid.classList.toggle('mc-mirror', e.target.checked));
    $('#mcSnap').addEventListener('click', () => { const c = document.createElement('canvas'); c.width = vid.videoWidth; c.height = vid.videoHeight; c.getContext('2d').drawImage(vid, 0, 0); c.toBlob(b => download(b, 'webcam-photo.jpg'), 'image/jpeg', 0.92); });
    $('#mcRec').addEventListener('click', () => {
        if (!stream || !window.MediaRecorder) return; const chunks = []; rec = new MediaRecorder(stream); rec.ondataavailable = e => chunks.push(e.data);
        rec.onstop = () => { const b = new Blob(chunks, { type: rec.mimeType }); const p = $('#mcPlay'); p.src = URL.createObjectURL(b); p.hidden = false; p.play().catch(() => {}); msg('Listen back: is your voice clear, without echo or hum?', 't-ok'); };
        rec.start(); let t = 5; $('#mcRec').disabled = true; msg('Recording… speak now (' + t + ')');
        const iv = setInterval(() => { t--; if (t > 0) msg('Recording… speak now (' + t + ')'); else { clearInterval(iv); rec.stop(); $('#mcRec').disabled = false; } }, 1000);
    });
    if (navigator.mediaDevices) devices().catch(() => {});
})();
