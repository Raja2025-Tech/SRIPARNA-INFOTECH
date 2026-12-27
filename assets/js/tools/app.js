/* Digital Tools hub: install "SI Tools" as an app, and save every tool for
   offline use. Saving asks the service worker (sw.js) to fill its "si-tools"
   cache from assets/js/tools/offline-files.json; after that, tool pages open
   from the cache when there is no connection. If tools were saved before and
   this deploy is newer, they are refreshed quietly while online. */
(function () {
    'use strict';
    const card = document.getElementById('appCard'); if (!card) return;
    const $ = id => document.getElementById(id);
    const btnI = $('appInstall'), btnS = $('appSave'), how = $('appHow'), msg = $('appMsg'), barW = $('appBarWrap'), bar = $('appBar');
    const KEY = 'si_tools_offline';
    const build = card.dataset.build || '';
    const ev = (name, p) => { try { window.gtag && gtag('event', name, p || {}); } catch (e) {} };
    const mb = b => (b / 1048576).toFixed(1) + ' MB';
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}

    /* ---- install ---- */
    let deferred = null;
    if (standalone) {
        how.hidden = false; how.textContent = 'You are using the SI Tools app. Tip: save the tools below so they also open without internet.';
    } else if (ios) {
        how.hidden = false;
        how.innerHTML = 'On iPhone or iPad: open this page in <strong>Safari</strong>, tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>. <span lang="bn">Safari-তে Share চেপে "Add to Home Screen" বাছুন।</span>';
    } else {
        // Chrome / Edge / Samsung Internet fire this when the app can be installed.
        setTimeout(() => { if (!deferred && !standalone) { how.hidden = false; how.innerHTML = 'To install: open your browser menu <strong>⋮</strong> and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>. <span lang="bn">ব্রাউজারের মেনু ⋮ থেকে "Install app" বা "Add to Home screen" বাছুন।</span>'; } }, 3500);
    }
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; btnI.hidden = false; how.hidden = true; });
    btnI.addEventListener('click', async () => {
        if (!deferred) return;
        deferred.prompt();
        const r = await deferred.userChoice.catch(() => null);
        ev('app_install_prompt', { outcome: r ? r.outcome : 'unknown' });
        deferred = null; btnI.hidden = true;
    });
    window.addEventListener('appinstalled', () => { btnI.hidden = true; msg.className = 't-ok'; msg.textContent = 'SI Tools is on your home screen.'; ev('app_installed'); });

    /* ---- save for offline ---- */
    const show = s => {
        if (!s) return;
        msg.className = 't-ok';
        msg.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Saved on this device (' + s.total + ' files, ' + mb(s.bytes) + '). Most tools now open without internet. Still need a connection: Internet Speed check and Phone to PC transfer. Image to Text and the automatic background remover work offline after one online use. <span lang="bn">সেভ হয়েছে — বেশিরভাগ টুল এখন নেট ছাড়াও খুলবে।</span>';
        btnS.innerHTML = '<i class="fa-solid fa-rotate" aria-hidden="true"></i> Update saved tools';
    };
    async function save(quiet) {
        if (!('serviceWorker' in navigator) || !('caches' in window)) { msg.className = 't-warn'; msg.textContent = 'This browser cannot save pages for offline use. Try Chrome, Edge, Safari or Samsung Internet.'; return; }
        if (!navigator.onLine) { if (!quiet) { msg.className = 't-warn'; msg.textContent = 'You are offline. Connect to the internet once to save the tools.'; } return; }
        const reg = await navigator.serviceWorker.ready.catch(() => null);
        if (!reg || !reg.active) { if (!quiet) { msg.className = 't-warn'; msg.textContent = 'Getting ready… please try again in a few seconds.'; } return; }
        try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
        btnS.disabled = true;
        if (!quiet) { barW.hidden = false; bar.style.width = '0'; msg.className = 't-note'; msg.textContent = 'Saving tools… keep this page open.'; }
        const onMsg = e => {
            const d = e.data || {}; if (d.type !== 'save-tools') return;
            if (d.state === 'progress' && !quiet) { bar.style.width = Math.round(d.done / d.total * 100) + '%'; msg.textContent = 'Saving tools… ' + d.done + ' of ' + d.total + ' files (' + mb(d.bytes) + ')'; }
            if (d.state === 'done') {
                navigator.serviceWorker.removeEventListener('message', onMsg);
                saved = { build, total: d.total, bytes: d.bytes, at: Date.now() };
                try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (err) {}
                btnS.disabled = false; barW.hidden = true; show(saved);
                ev('tools_saved_offline', { files: d.total, quiet: !!quiet });
            }
            if (d.state === 'error') {
                navigator.serviceWorker.removeEventListener('message', onMsg);
                btnS.disabled = false; barW.hidden = true;
                if (!quiet) { msg.className = 't-warn'; msg.textContent = 'Could not save everything (' + d.message + '). Check your connection and try again.'; }
                else if (saved) show(saved);
            }
        };
        navigator.serviceWorker.addEventListener('message', onMsg);
        reg.active.postMessage({ type: 'save-tools' });
    }
    btnS.addEventListener('click', () => save(false));
    if (saved) {
        show(saved);
        if (saved.build !== build && navigator.onLine) window.addEventListener('load', () => setTimeout(() => save(true), 4000));
    }
})();
