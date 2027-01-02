---
---
/* Sriparna Infotech service worker.
   - Pages, CSS and JS: network-first, so a deploy is visible on the very
     next load; the cached copy (or /offline for pages) is used only when
     there is no connection. CSS/JS were stale-while-revalidate at first,
     which paired fresh HTML with the previous deploy's stylesheet for one
     visit and broke the layout. Do not go back to that.
   - Other same-origin assets (images, video, icons): stale-while-revalidate.
   - Cross-origin requests (fonts, icons, GA, the lead-form worker) are
     never touched. The version below changes on every Jekyll build, so
     each deploy clears old caches.
   - "si-tools" is the one cache a deploy does not clear: the Digital Tools
     a visitor chose to save for offline use (the button on /digital-tools
     posts {type:'save-tools'}; the file list is assets/js/tools/offline-files.json).
     Pages there are still network-first, so online visitors always get the
     new deploy; a later save replaces the whole cache. */
const VERSION = 'si-{{ site.time | date: "%Y%m%d%H%M%S" }}';
const TOOLS = 'si-tools';
const PRECACHE = ['/', '/offline', '/digital-tools', '/assets/css/tools.css', '/assets/js/tools/common.js', '/assets/css/theme.css', '/assets/css/icons.css', '/assets/css/icons-tools.css', '/assets/js/site.js',
                  '/assets/js/reviews-config.js', '/assets/fonts/inter-latin-var.woff2',
                  '/assets/fonts/plus-jakarta-sans-latin-var.woff2',
                  '/assets/img/logo-compact.webp', '/assets/img/technician-poster.webp'];

self.addEventListener('install', e => {
    // cache:'reload' bypasses the 10-minute HTTP cache so the precache is this deploy's files.
    e.waitUntil(caches.open(VERSION)
        .then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' }))))
        .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== TOOLS).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

const put = (req, res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; };

self.addEventListener('fetch', e => {
    const req = e.request;
    const url = new URL(req.url);
    if (req.method !== 'GET' || url.origin !== location.origin) return;
    if (req.headers.has('range')) return;   // let the browser handle video range requests itself

    if (req.mode === 'navigate') {
        // ignoreSearch: the installed app opens /digital-tools?source=pwa.
        e.respondWith(fetch(req).then(res => put(req, res))
            .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('/offline'))));
        return;
    }
    if (/\.(css|js)$/.test(url.pathname)) {
        // ignoreSearch: pages request these with a ?v=<build> cache-buster.
        e.respondWith(fetch(req).then(res => put(req, res))
            .catch(() => caches.match(req, { ignoreSearch: true })));
        return;
    }
    e.respondWith(
        caches.match(req).then(hit => {
            const net = fetch(req).then(res => put(req, res)).catch(() => hit);
            return hit || net;
        })
    );
});

/* Save every tool for offline use. Reports progress to the page that asked.
   Files go into a fresh cache that replaces "si-tools" only when complete,
   so a dropped connection never leaves a half-saved set behind. */
self.addEventListener('message', e => {
    const d = e.data || {};
    if (d.type !== 'save-tools') return;
    const reply = msg => { try { e.source && e.source.postMessage(Object.assign({ type: 'save-tools' }, msg)); } catch (_) {} };
    e.waitUntil((async () => {
        try {
            const list = await (await fetch('/assets/js/tools/offline-files.json', { cache: 'no-store' })).json();
            const files = list.files.filter(Boolean), tmp = await caches.open(TOOLS + '-new');
            let done = 0, bytes = 0;
            const queue = files.slice();
            const worker = async () => {
                while (queue.length) {
                    const u = queue.shift();
                    const res = await fetch(new Request(u, { cache: 'reload' }));
                    if (!res.ok) throw new Error(u + ' ' + res.status);
                    const blob = await res.clone().blob(); bytes += blob.size;
                    await tmp.put(u, res);
                    done++; reply({ state: 'progress', done, total: files.length, bytes });
                }
            };
            await Promise.all([worker(), worker(), worker(), worker()]);
            await caches.delete(TOOLS);
            const fin = await caches.open(TOOLS);
            for (const r of await tmp.keys()) await fin.put(r, await tmp.match(r));
            await caches.delete(TOOLS + '-new');
            reply({ state: 'done', total: files.length, bytes, version: list.version });
        } catch (err) {
            await caches.delete(TOOLS + '-new');
            reply({ state: 'error', message: String(err && err.message || err) });
        }
    })());
});
