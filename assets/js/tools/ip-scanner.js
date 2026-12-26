/* IP Scanner for your own network. A website cannot scan a local network
   (browsers block it), so the visitor runs a short, readable PowerShell
   command on their Windows PC; it pings their own subnet, reads the ARP
   table, checks a few common ports and copies the result. They paste it
   here, and the page identifies each device by MAC vendor and open ports,
   and compares with the last saved scan to show new devices. */
(function () {
    'use strict';
    const { $, esc, copy, download, fmt } = window.SIT;
    const box = $('#isPaste'); if (!box) return;
    const PS = [
        "$ErrorActionPreference='SilentlyContinue'",
        "$c=Get-NetIPConfiguration|?{$_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up'}|select -First 1",
        "$ip=$c.IPv4Address.IPAddress;$gw=$c.IPv4DefaultGateway.NextHop;$pl=$c.IPv4Address.PrefixLength",
        "$b=($ip -split '\\.')[0..2] -join '.';Write-Host \"Scanning $b.1-254 ...\" -f Cyan",
        "$pg=1..254|%{[pscustomobject]@{a=\"$b.$_\";t=(New-Object Net.NetworkInformation.Ping).SendPingAsync(\"$b.$_\",800)}}",
        "try{[Threading.Tasks.Task]::WaitAll([Threading.Tasks.Task[]]$pg.t)}catch{}",
        "$nb=Get-NetNeighbor -AddressFamily IPv4|?{$_.IPAddress -like \"$b.*\" -and $_.State -ne 'Unreachable' -and $_.LinkLayerAddress -notmatch '^(00-){5}00$|^(FF-){5}FF$'}",
        "$all=@($pg|?{$_.t.Result.Status -eq 'Success'}|%{$_.a})+@($nb.IPAddress)|?{$_}|sort -Unique {[version]$_}",
        "$ports=80,443,554,8000,37777,34567,9100,631,22,23,3389,445,8080",
        "$cn=foreach($a in $all){foreach($p in $ports){$t=New-Object Net.Sockets.TcpClient;[pscustomobject]@{a=$a;p=$p;c=$t;k=$t.ConnectAsync($a,$p)}}}",
        "$hn=foreach($a in $all){[pscustomobject]@{a=$a;k=[Net.Dns]::GetHostEntryAsync($a)}};Start-Sleep -m 1500",
        "$rows=foreach($a in $all){$m=($nb|?{$_.IPAddress -eq $a}|select -First 1).LinkLayerAddress;$h=($hn|?{$_.a -eq $a}).k;$h=if($h.IsCompleted -and -not $h.IsFaulted){$h.Result.HostName}else{''};$o=($cn|?{$_.a -eq $a -and $_.c.Connected}|%{$_.p}) -join ' ';\"$a,$m,$h,$o\"}",
        "$cn|%{$_.c.Close()};\"SIT-SCAN 1,$ip,$gw,$pl`n\"+($rows -join \"`n\")|Set-Clipboard",
        "Write-Host \"Done: $($all.Count) devices. The result is copied - paste it on the website.\" -f Green"
    ].join('\n');
    $('#isCmd').textContent = PS;
    $('#isCopy').addEventListener('click', e => copy(PS, e.currentTarget));
    let oui = null;
    const loadOui = async () => oui || (oui = await (await fetch('/assets/vendor/oui-lite.json')).json());
    const PORT = { 80: 'web page', 443: 'secure web page', 554: 'RTSP video (camera)', 8000: 'Hikvision / CCTV app port', 37777: 'Dahua / CP Plus port', 34567: 'XMEye DVR port', 9100: 'printer (raw)', 631: 'printer (IPP)', 22: 'SSH', 23: 'Telnet (unsafe)', 3389: 'Windows Remote Desktop', 445: 'Windows file sharing', 8080: 'web page (alt)' };
    const TYPE = { cctv: 'CCTV camera / DVR / NVR', router: 'Router / Wi-Fi / ONT', printer: 'Printer', phone: 'Phone / tablet', pc: 'Computer / laptop', iot: 'Smart device / TV', storage: 'Storage (NAS)', attendance: 'Attendance machine' };
    function guess(d, gw) {
        const p = d.ports; let t = d.vt;
        if (d.ip === gw) t = 'router';
        else if (p.includes(554) || p.includes(37777) || p.includes(34567) || (p.includes(8000) && !t)) t = 'cctv';
        else if (p.includes(9100) || p.includes(631)) t = 'printer';
        else if (p.includes(3389) || (p.includes(445) && !t)) t = 'pc';
        return t;
    }
    let last = null;
    async function analyse() {
        const lines = box.value.trim().split(/\r?\n/).map(l => l.trim()).filter(Boolean); const out = $('#isOut');
        if (!lines.length) { out.innerHTML = ''; return; }
        const head = lines[0].startsWith('SIT-SCAN') ? lines.shift().split(',') : null;
        const myIp = head ? head[1] : '', gw = head ? head[2] : '';
        await loadOui();
        const seen = new Set(), devs = [];
        lines.forEach(l => {
            let ip, mac = '', host = '', ports = '';
            const csv = l.split(',');
            if (csv.length >= 2 && /^\d+\.\d+\.\d+\.\d+$/.test(csv[0].trim())) [ip, mac = '', host = '', ports = ''] = csv;
            else { // any other list: router "connected devices", arp -a (Windows/Mac/Linux), DHCP table
                const im = l.match(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/), mm = l.match(/\b([0-9a-f]{1,2}(?:[:-][0-9a-f]{1,2}){5}|[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}|[0-9a-f]{12})\b/i);
                if (!im) return; ip = im[1];
                if (mm) mac = mm[1].includes(':') || mm[1].includes('-') ? mm[1].split(/[:-]/).map(x => x.padStart(2, '0')).join('') : mm[1];
                host = l.replace(im[0], ' ').replace(mm ? mm[0] : '', ' ').replace(/[()?\[\]]/g, ' ').split(/\s+/).filter(w => w && !/^(dynamic|static|ether|ethernet|on|at|ifscope|permanent|reachable|stale|delay|lladdr|dev|incomplete|wired|wireless|online|offline|connected|yes|no|-+|\d+[smhd]?|\d+:\d+(:\d+)?|(en|eth|wlan|br|lan|wl|ra)\d*|wlp\S*|enp\S*|\d+(\.\d+)?\s*[kmg]?b(ps)?|2\.4g(hz)?|5g(hz)?)$/i.test(w)).join(' ').slice(0, 40);
                if (/^(interface|internet|address|ip|mac|type|hostname|name)\b/i.test(host) && !mm) return;
            }
            ip = ip.trim(); if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip) || ip.split('.').some(x => +x > 255) || /\.(0|255)$/.test(ip) || /^(224|239|255|0|127)\./.test(ip) || seen.has(ip)) return;
            const m = mac.toUpperCase().replace(/[^0-9A-F]/g, ''); if (/^0{12}$|^F{12}$|^01005E/.test(m)) return; seen.add(ip);
            const i = m.length === 12 ? oui.m[m.slice(0, 6)] : undefined, rand = m.length === 12 && (parseInt(m[1], 16) & 2) === 2;
            devs.push({ ip, mac: m.length === 12 ? m.match(/../g).join(':') : '', host: host.trim(), ports: ports.trim() ? ports.trim().split(/\s+/).map(Number).filter(n => n > 0) : [], vendor: i != null ? oui.n[i] : rand ? 'Private (random) MAC' : '', vt: i != null ? oui.t[i] : rand ? 'phone' : '', rand });
        });
        devs.sort((a, b) => a.ip.split('.').reduce((s, x) => s * 256 + +x, 0) - b.ip.split('.').reduce((s, x) => s * 256 + +x, 0));
        if (!devs.length) { out.innerHTML = '<p class="t-warn">No IP addresses found in what you pasted. Paste the result of the command above, or your router\'s list of connected devices.</p>'; last = null; $('#isSave').disabled = $('#isCsv').disabled = true; return; }
        devs.forEach(d => { d.type = guess(d, gw); });
        let prev = []; try { prev = JSON.parse(localStorage.getItem('sit:ipscan') || '[]'); } catch (e) {}
        const known = new Set(prev.map(p => p.mac || p.ip)), isNew = d => prev.length && !known.has(d.mac || d.ip);
        const macCount = {}; devs.forEach(d => { if (d.mac) macCount[d.mac] = (macCount[d.mac] || 0) + 1; });
        const used = new Set(devs.map(d => +d.ip.split('.')[3])), base = (gw || devs[0].ip).split('.').slice(0, 3).join('.');
        const free = []; for (let i = 200; i <= 250 && free.length < 6; i++) if (!used.has(i)) free.push(base + '.' + i);
        const counts = {}; devs.forEach(d => { const k = d.type || 'other'; counts[k] = (counts[k] || 0) + 1; });
        const risky = devs.filter(d => d.ports.includes(23) || (d.type === 'cctv' && d.ports.includes(80)));
        const st = (b, s, hl) => '<div class="t-stat' + (hl ? ' hl' : '') + '"><b>' + b + '</b><span>' + s + '</span></div>';
        out.innerHTML = '<div class="t-stats">' + st(devs.length, 'devices found', true) + Object.entries(counts).map(([k, n]) => st(n, (TYPE[k] || 'Unknown').toLowerCase())).join('') + '</div>' +
            (prev.length && devs.some(isNew) ? '<p class="t-verdict bad">' + devs.filter(isNew).length + ' device(s) not in your last saved scan. If you don\'t recognise them, change your Wi-Fi password.</p>' : '') +
            (Object.values(macCount).some(n => n > 1) ? '<p class="t-warn">The same MAC address appears on more than one IP — this can mean an IP conflict or a device with two addresses.</p>' : '') +
            '<div class="t-table-wrap"><table class="t-table t-items"><thead><tr><th>IP</th><th>Device</th><th>Maker</th><th>Open</th></tr></thead><tbody>' +
            devs.map(d => '<tr' + (isNew(d) ? ' class="is-new"' : '') + '><td data-l="IP" class="t-mono">' + esc(d.ip) + (d.ip === myIp ? ' <b>(this PC)</b>' : d.ip === gw ? ' <b>(router)</b>' : '') + (isNew(d) ? ' <span class="t-badge">new</span>' : '') + '</td><td data-l="Device">' + esc(TYPE[d.type] || 'Unknown') + (d.host ? '<br><small>' + esc(d.host) + '</small>' : '') + '</td><td data-l="Maker">' + esc(d.vendor || '—') + (d.mac ? '<br><small class="t-mono">' + d.mac + '</small>' : '') + '</td><td data-l="Open">' + (d.ports.length ? d.ports.map(p => '<span title="' + esc(PORT[p] || '') + '">' + p + '</span>').join(', ') : '—') + '</td></tr>').join('') + '</tbody></table></div>' +
            (risky.length ? '<p class="t-warn">Check these: ' + risky.map(d => esc(d.ip) + (d.ports.includes(23) ? ' has Telnet open (unsafe, turn it off)' : ' is a camera/DVR with its web page open — make sure its default password is changed')).join('; ') + '.</p>' : '') +
            (free.length ? '<p class="t-note">Free addresses for fixed devices (CCTV, printer): ' + free.join(', ') + '. Keep them outside your router\'s DHCP range.</p>' : '') +
            '<p class="t-note">Open ports: 554/8000/37777 = camera or DVR, 9100/631 = printer, 3389 = Remote Desktop, 445 = file sharing. Phones often hide behind a random MAC and may sleep, so they can be missing.</p>';
        last = devs; $('#isSave').disabled = $('#isCsv').disabled = false;
    }
    box.addEventListener('input', analyse);
    $('#isSave').addEventListener('click', () => { if (!last) return; localStorage.setItem('sit:ipscan', JSON.stringify(last.map(d => ({ ip: d.ip, mac: d.mac })))); $('#isMsg').textContent = 'Saved as your normal list of devices (' + fmt(last.length, 0) + '). Next time, new devices will be highlighted.'; });
    $('#isCsv').addEventListener('click', () => last && download(new Blob(['IP,MAC,Maker,Device,Hostname,Open ports\n' + last.map(d => [d.ip, d.mac, '"' + d.vendor + '"', '"' + (TYPE[d.type] || '') + '"', d.host, d.ports.join(' ')].join(',')).join('\n')], { type: 'text/csv' }), 'network-scan.csv'));
    $('#isMac').addEventListener('input', async e => { const m = e.target.value.toUpperCase().replace(/[^0-9A-F]/g, ''); if (m.length < 6) { $('#isMacOut').textContent = ''; return; } await loadOui(); const i = oui.m[m.slice(0, 6)]; $('#isMacOut').textContent = i != null ? oui.n[i] + ' — ' + TYPE[oui.t[i]] : (parseInt(m[1], 16) & 2) ? 'Private (random) MAC — usually a phone with privacy mode on' : 'Not in our list of common brands'; });
})();
