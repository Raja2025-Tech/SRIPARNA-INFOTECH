/* PDF Password Remover and Protect PDF, both on qpdf (WebAssembly).
   The page sets data-mode="unlock" or "protect" on #plTool. Nothing is
   uploaded: the file is read, processed and saved in the browser. */
(function () {
    'use strict';
    const { $, kb, esc, download, drop, qpdf, baseName, event } = window.SIT;
    const root = $('#plTool'); if (!root) return;
    const mode = root.dataset.mode, msg = $('#plMsg'), out = $('#plOut');
    let file = null;
    const say = (t, cls) => { msg.className = cls || 't-note'; msg.innerHTML = t; };
    drop($('#plDrop'), files => {
        const f = files.find(x => /pdf$/i.test(x.type) || /\.pdf$/i.test(x.name));
        if (!f) return say('Please choose a PDF file.', 't-warn');
        file = f; out.innerHTML = '';
        $('#plFile').innerHTML = '<i class="fa-solid fa-file-pdf" aria-hidden="true"></i> ' + esc(f.name) + ' · ' + kb(f.size);
        $('#plGo').disabled = false; say('');
        if (mode === 'unlock') check();
    });
    /* Tell the visitor whether the file is locked at all, and how. */
    async function check() {
        try {
            const m = await qpdf(); m.FS.writeFile('/in.pdf', new Uint8Array(await file.arrayBuffer()));
            const rc = m.run(['--show-encryption', '/in.pdf']), out = m.outs.join('\n');
            // rc 2 + "invalid password": needs a password; "not encrypted": nothing to do; else restrictions only
            const need = rc === 2 && (/invalid password/i.test(m.errs.join(' ')) || !out), none = /not encrypted/i.test(out);
            $('#plState').innerHTML = need ? '<p class="t-verdict bad">This PDF asks for a password to open. Type it below.</p>' :
                !none ? '<p class="t-verdict good">This PDF opens without a password but has restrictions (printing, copying or editing). Press Remove to lift them — no password needed.</p>' :
                '<p class="t-verdict good">This PDF has no password. Nothing to remove.</p>';
            $('#plPassW').hidden = !need;
        } catch (e) { $('#plState').innerHTML = ''; }
    }
    $('#plGo').addEventListener('click', async () => {
        if (!file) return;
        const btn = $('#plGo'); btn.disabled = true; say('Working…');
        try {
            const m = await qpdf(); m.FS.writeFile('/in.pdf', new Uint8Array(await file.arrayBuffer()));
            let args, name;
            if (mode === 'unlock') {
                args = ['--password=' + $('#plPass').value, '--decrypt', '/in.pdf', '/out.pdf'];
                name = baseName(file.name) + '-unlocked.pdf';
            } else {
                const up = $('#plUser').value, op = $('#plOwner').value || up + '-owner-' + Math.random().toString(36).slice(2, 10);
                if (!up && !$('#plOwner').value) { say('Type a password to open the file, or a permissions password.', 't-warn'); btn.disabled = false; return; }
                if (up && up !== $('#plUser2').value) { say('The two passwords do not match.', 't-warn'); btn.disabled = false; return; }
                const r = [];
                if (!$('#plPrint').checked) r.push('--print=none');
                if (!$('#plCopy').checked) r.push('--extract=n');
                if (!$('#plEdit').checked) r.push('--modify=none');
                args = ['--encrypt', up, op, '256', ...r, '--', '/in.pdf', '/out.pdf'];
                name = baseName(file.name) + '-protected.pdf';
            }
            const rc = m.run(args);
            if (rc !== 0 && rc !== 3) {
                const e = m.errs.join(' ');
                if (/invalid password/i.test(e) || (mode === 'unlock' && rc === 2 && !e)) say('That password is not right. Check capital letters and try again. Bank statements often use your date of birth or the first letters of your name with a number.', 't-warn');
                else say('This PDF could not be processed. It may be damaged. ' + esc(e.slice(0, 160)), 't-warn');
                btn.disabled = false; return;
            }
            const data = m.FS.readFile('/out.pdf'), blob = new Blob([data], { type: 'application/pdf' });
            out.innerHTML = '<div class="t-stats"><div class="t-stat hl"><b>' + (mode === 'unlock' ? 'Unlocked' : 'Locked') + '</b><span>' + esc(name) + '</span></div><div class="t-stat"><b>' + kb(blob.size) + '</b><span>new file size</span></div></div>';
            const a = document.createElement('button'); a.type = 'button'; a.className = 't-btn primary'; a.innerHTML = '<i class="fa-solid fa-download" aria-hidden="true"></i> Download PDF';
            a.addEventListener('click', () => download(blob, name)); out.appendChild(a);
            say(mode === 'unlock' ? 'Done. The new copy opens without a password. Keep it safe, since anyone can now open it.' : 'Done. ' + ($('#plUser').value ? 'The file now asks for your password to open.' : 'The file opens freely but the restrictions you chose apply.'), 't-ok');
            event('tool_' + mode, {});
            download(blob, name);
        } catch (e) { say('Something went wrong: ' + esc(e.message), 't-warn'); }
        btn.disabled = false;
    });
    const show = $('#plShow');
    if (show) show.addEventListener('change', () => root.querySelectorAll('input[data-pw]').forEach(i => { i.type = show.checked ? 'text' : 'password'; }));
})();
