/* Phone ↔ computer file transfer over WebRTC (device to device).
   PeerJS's public server only introduces the two devices; files then go
   directly between them, encrypted by WebRTC (DTLS). On the same Wi-Fi the
   data stays inside the local network, so it runs at Wi-Fi speed. */
(function () {
    'use strict';
    const { $, esc, kb, download, loadScript, zip, copy } = window.SIT;
    if (!$('#ftStart')) return;
    const CHUNK = 64 * 1024, HIGH = 8 * 1024 * 1024;
    let peer = null, conn = null, queue = [], sending = false, received = [], cur = null;
    const msg = (t, c) => { const m = $('#ftMsg'); m.className = c || 't-note'; m.innerHTML = t; };
    const code = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
    async function mkPeer(id) {
        await loadScript('/assets/vendor/peerjs.min.js');
        const opt = { debug: 0 }, ov = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('peerhost');
        if (ov) { const [h, p] = ov.split(':'); Object.assign(opt, { host: h, port: +p, path: '/', secure: false }); }
        return new Promise((res, rej) => { const p = new window.Peer(id ? 'sit-ft-' + id : undefined, opt); p.on('open', () => res(p)); p.on('error', e => rej(e)); setTimeout(() => rej(new Error('timeout')), 15000); });
    }
    const fail = e => msg(e && e.type === 'unavailable-id' ? 'That code is busy, press Start again.' : e && e.type === 'peer-unavailable' ? 'No device is waiting with that code. Check the code, and keep the other page open.' : 'Could not connect (' + esc((e && (e.type || e.message)) || 'network') + '). Check the internet on both devices and try again.', 't-warn');
    $('#ftStart').addEventListener('click', async () => {
        const c = code(); msg('Getting a code…');
        try { peer = await mkPeer(c); } catch (e) { return fail(e); }
        const url = location.origin + location.pathname + '#join=' + c;
        $('#ftCode').textContent = c.slice(0, 3) + ' ' + c.slice(3); $('#ftWait').hidden = false; $('#ftStartW').hidden = true;
        await loadScript('/assets/vendor/qrcode.min.js'); const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('#ftQr').innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
        $('#ftLink').dataset.url = url;
        msg('Scan the QR code with the other device\'s camera, or type the code there.');
        peer.on('connection', c2 => { if (conn) { c2.close(); return; } wire(c2); });
        peer.on('error', fail);
    });
    $('#ftLink').addEventListener('click', e => copy(e.currentTarget.dataset.url, e.currentTarget));
    async function join(c) {
        c = c.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) return msg('The code has 6 letters and numbers.', 't-warn');
        msg('Connecting…');
        try { peer = await mkPeer(); } catch (e) { return fail(e); }
        const c2 = peer.connect('sit-ft-' + c, { reliable: true, serialization: 'raw' }); peer.on('error', fail); wire(c2);
    }
    $('#ftJoin').addEventListener('click', () => join($('#ftIn').value));
    $('#ftIn').addEventListener('keydown', e => { if (e.key === 'Enter') join($('#ftIn').value); });
    function wire(c) {
        conn = c; conn.serialization = 'raw';
        conn.on('open', () => {
            $('#ftConn').hidden = false; $('#ftSetup').hidden = true; msg('Connected. Choose files to send — the other device can send to you too.', 't-ok');
            const pc = conn.peerConnection; if (pc && pc.getStats) setTimeout(async () => { try { const st = await pc.getStats(); let lan = null; st.forEach(r => { if (r.type === 'candidate-pair' && r.state === 'succeeded' && r.nominated) { const l = st.get(r.localCandidateId), rm = st.get(r.remoteCandidateId); lan = l && rm && l.candidateType === 'host' && rm.candidateType === 'host'; } }); $('#ftRoute').textContent = lan === true ? 'Direct on your Wi-Fi — fastest' : lan === false ? 'Direct over the internet — speed depends on both connections' : ''; } catch (e) {} }, 1500);
        });
        conn.on('data', onData);
        conn.on('close', () => { msg('The other device disconnected. Press Start again to reconnect.', 't-warn'); $('#ftConn').hidden = true; $('#ftSetup').hidden = false; $('#ftWait').hidden = true; $('#ftStartW').hidden = false; conn = null; });
        conn.on('error', fail);
    }
    function row(name, size, dir) {
        const el = document.createElement('div'); el.className = 'ft-row'; el.innerHTML = '<div class="ft-top"><b>' + (dir === 'out' ? '↑ ' : '↓ ') + esc(name) + '</b><span>' + kb(size) + '</span></div><div class="sw-bar"><span></span></div><small class="ft-st">waiting</small>';
        $('#ftList').prepend(el); return el;
    }
    const prog = (el, done, size, t0) => { el.querySelector('.sw-bar span').style.width = (size ? done / size * 100 : 100) + '%'; const s = (performance.now() - t0) / 1000, sp = done / Math.max(s, 0.001); el.querySelector('.ft-st').textContent = kb(done) + ' of ' + kb(size) + ' · ' + kb(sp) + '/s'; };
    $('#ftFiles').addEventListener('change', e => { addFiles(Array.from(e.target.files)); e.target.value = ''; });
    const dz = $('#ftDrop'); ['dragover', 'dragenter'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); })); ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
    dz.addEventListener('drop', e => addFiles(Array.from(e.dataTransfer.files)));
    function addFiles(fs) { fs.forEach(f => queue.push({ f, el: row(f.name, f.size, 'out') })); pump(); }
    const wait = () => new Promise(r => { const dc = conn.dataChannel; if (!dc || dc.bufferedAmount < HIGH) return r(); dc.bufferedAmountLowThreshold = HIGH / 2; const h = () => { dc.removeEventListener('bufferedamountlow', h); r(); }; dc.addEventListener('bufferedamountlow', h); });
    async function pump() {
        if (sending || !conn || !conn.open) return; sending = true;
        while (queue.length && conn && conn.open) {
            const { f, el } = queue.shift(), id = Math.random().toString(36).slice(2), t0 = performance.now();
            conn.send(JSON.stringify({ t: 'meta', id, name: f.name, size: f.size, type: f.type }));
            for (let off = 0; off < f.size; off += CHUNK) { await wait(); conn.send(await f.slice(off, off + CHUNK).arrayBuffer()); if ((off / CHUNK) % 16 === 0) prog(el, Math.min(f.size, off + CHUNK), f.size, t0); }
            conn.send(JSON.stringify({ t: 'end', id })); prog(el, f.size, f.size, t0); el.classList.add('done'); el.querySelector('.ft-st').textContent += ' · sent ✓';
        }
        sending = false;
    }
    function onData(d) {
        if (typeof d === 'string') {
            let m; try { m = JSON.parse(d); } catch (e) { return; }
            if (m.t === 'meta') cur = { meta: m, parts: [], got: 0, t0: performance.now(), el: row(m.name, m.size, 'in') };
            else if (m.t === 'end' && cur) { const blob = new Blob(cur.parts, { type: cur.meta.type || 'application/octet-stream' }), file = { name: cur.meta.name, blob }; received.push(file); prog(cur.el, cur.got, cur.meta.size, cur.t0); finishRow(cur.el, file); cur = null; $('#ftZip').disabled = false; }
            else if (m.t === 'text') { const el = document.createElement('div'); el.className = 'ft-row'; el.innerHTML = '<div class="ft-top"><b>↓ Text</b></div><p class="ft-text">' + esc(m.text) + '</p>'; const b = document.createElement('button'); b.type = 'button'; b.className = 't-btn'; b.innerHTML = '<i class="fa-solid fa-copy" aria-hidden="true"></i> Copy'; b.addEventListener('click', () => copy(m.text, b)); el.appendChild(b); $('#ftList').prepend(el); }
            return;
        }
        if (!cur) return; const buf = d instanceof ArrayBuffer ? d : d.buffer || d; cur.parts.push(buf); cur.got += buf.byteLength || buf.size || 0;
        if (cur.parts.length % 16 === 0) prog(cur.el, cur.got, cur.meta.size, cur.t0);
    }
    function finishRow(el, file) {
        el.classList.add('done'); const b = document.createElement('button'); b.type = 'button'; b.className = 't-btn'; b.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Save';
        b.addEventListener('click', () => download(file.blob, file.name)); el.appendChild(b);
        if (/^image\//.test(file.blob.type)) { const i = document.createElement('img'); i.alt = ''; i.className = 'ft-img'; i.src = URL.createObjectURL(file.blob); el.appendChild(i); }
        if ($('#ftAuto').checked) download(file.blob, file.name);
    }
    $('#ftSendText').addEventListener('click', () => { const t = $('#ftText').value; if (!t || !conn) return; conn.send(JSON.stringify({ t: 'text', text: t })); const el = document.createElement('div'); el.className = 'ft-row done'; el.innerHTML = '<div class="ft-top"><b>↑ Text sent</b></div><p class="ft-text">' + esc(t) + '</p>'; $('#ftList').prepend(el); $('#ftText').value = ''; });
    $('#ftZip').addEventListener('click', async () => received.length && download(await zip(received), 'received-files.zip'));
    $('#ftEnd').addEventListener('click', () => { if (conn) conn.close(); if (peer) peer.destroy(); peer = null; });
    const m = location.hash.match(/join=([A-Z0-9]{6})/i); if (m) { $('#ftIn').value = m[1]; history.replaceState(null, '', location.pathname); join(m[1]); }
})();
