(function () {
    'use strict';
    const { $, persist, esc, fmt } = window.SIT;
    const form = $('#snForm'); if (!form) return;
    const toInt = ip => ip.split('.').reduce((a, o) => (a * 256) + +o, 0) >>> 0;
    const toIp = n => [24, 16, 8, 0].map(s => (n >>> s) & 255).join('.');
    const valid = ip => /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split('.').every(o => +o <= 255);
    const bin = n => [24, 16, 8, 0].map(s => ((n >>> s) & 255).toString(2).padStart(8, '0')).join('.');
    function run() {
        let ip = form.elements.ip.value.trim(), p = form.elements.cidr.value.trim();
        const m = ip.match(/^(.+)\/(\d+)$/); if (m) { ip = m[1]; p = m[2]; }
        if (valid(p)) { const mk = toInt(p); p = String(32 - Math.log2((~mk >>> 0) + 1)); }
        const pre = +p, out = $('#snOut');
        if (!valid(ip) || !(pre >= 0 && pre <= 32) || !Number.isInteger(pre)) { out.innerHTML = '<p class="t-warn">Type an IP like 192.168.1.10 and a prefix like 24 or a mask like 255.255.255.0.</p>'; return; }
        const n = toInt(ip), mask = pre ? (0xFFFFFFFF << (32 - pre)) >>> 0 : 0, net = (n & mask) >>> 0, bc = (net | ~mask) >>> 0;
        const hosts = pre >= 31 ? (pre === 32 ? 1 : 2) : Math.pow(2, 32 - pre) - 2, first = pre >= 31 ? net : net + 1, last = pre >= 31 ? bc : bc - 1;
        const o1 = n >>> 24, priv = o1 === 10 || (o1 === 172 && ((n >>> 16) & 255) >= 16 && ((n >>> 16) & 255) <= 31) || (o1 === 192 && ((n >>> 16) & 255) === 168);
        const kind = o1 === 127 ? 'Loopback (this device)' : (o1 === 169 && ((n >>> 16) & 255) === 254) ? 'Link-local (169.254 — device did not get an address from the router)' : o1 === 100 && ((n >>> 16) & 255) >= 64 && ((n >>> 16) & 255) <= 127 ? 'Carrier-grade NAT (ISP shared) — port forwarding for CCTV will not work, ask for a public or static IP' : priv ? 'Private (home / office network)' : o1 >= 224 ? 'Multicast / reserved' : 'Public internet address';
        const rows = [['Network address', toIp(net)], ['Subnet mask', toIp(mask) + ' (/' + pre + ')'], ['Wildcard mask', toIp(~mask >>> 0)], ['Broadcast', toIp(bc)], ['First usable host', toIp(first)], ['Last usable host', toIp(last)], ['Usable hosts', fmt(hosts, 0)], ['Type', kind], ['IP in binary', bin(n)], ['Mask in binary', bin(mask)]];
        out.innerHTML = '<div class="t-table-wrap"><table class="t-table t-items"><tbody>' + rows.map(r => '<tr><td data-l="Item"><b>' + r[0] + '</b></td><td data-l="Value" class="t-mono">' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table></div>' +
            (priv && pre === 24 ? '<p class="t-note">Tip for CCTV and printers: give fixed addresses from the top of the range, e.g. ' + toIp(net + 200) + ' to ' + toIp(net + 250) + ', and set the router DHCP to hand out only up to ' + toIp(net + 199) + ', so nothing clashes.</p>' : '');
        // split
        const sp = +form.elements.split.value; if (sp > pre && sp <= 30) { const cnt = Math.pow(2, sp - pre), size = Math.pow(2, 32 - sp); $('#snSplit').innerHTML = '<h3>' + cnt + ' subnets of /' + sp + ' (' + (size - 2) + ' hosts each)</h3><div class="t-table-wrap"><table class="t-table"><thead><tr><th>#</th><th>Network</th><th>Hosts</th><th>Broadcast</th></tr></thead><tbody>' + Array.from({ length: Math.min(cnt, 64) }, (_, i) => { const nn = net + i * size; return '<tr><td>' + (i + 1) + '</td><td class="t-mono">' + toIp(nn) + '/' + sp + '</td><td class="t-mono">' + toIp(nn + 1) + ' – ' + toIp(nn + size - 2) + '</td><td class="t-mono">' + toIp(nn + size - 1) + '</td></tr>'; }).join('') + '</tbody></table></div>' + (cnt > 64 ? '<p class="t-note">Showing the first 64.</p>' : ''); }
        else $('#snSplit').innerHTML = '';
    }
    persist(form, 'subnet'); form.addEventListener('input', run); run();
})();
