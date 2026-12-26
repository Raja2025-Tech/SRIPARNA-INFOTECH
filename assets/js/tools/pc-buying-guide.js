(function () {
    'use strict';
    const { $, persist, openWa, esc, copy } = window.SIT;
    const form = $('#pbForm'); if (!form) return;
    // level: 1 basic … 4 heavy
    const USE = {
        study: { n: 'Online classes, browsing, documents', lv: 1 }, office: { n: 'Office work, Excel, email', lv: 1 }, tally: { n: 'Tally, billing, GST software', lv: 2 },
        coding: { n: 'Programming / app development', lv: 3 }, photo: { n: 'Photo editing, Canva, Photoshop', lv: 3 }, video: { n: 'Video editing, YouTube', lv: 4 },
        gaming: { n: 'Gaming', lv: 4 }, cad: { n: 'AutoCAD, 3D, architecture', lv: 4 }, cctv: { n: 'Watching CCTV on many cameras', lv: 2 }
    };
    function spec() {
        const uses = [...form.querySelectorAll('[name=use]:checked')].map(i => i.value); if (!uses.length) uses.push('study');
        const lv = Math.max(...uses.map(u => USE[u].lv)), type = form.elements.type.value, years = +form.elements.years.value, tight = form.elements.budget.value === 'tight';
        const L = Math.min(4, lv + (years >= 6 ? 1 : 0)), gpu = uses.some(u => ['gaming', 'video', 'cad'].includes(u));
        const cpu = ['', 'Intel Core i3 (12th gen or newer) or AMD Ryzen 3 (5000 series or newer)', 'Intel Core i5 (12th gen or newer) or AMD Ryzen 5 (5000 series or newer)', 'Intel Core i5 / Ultra 5 (13th gen or newer) or AMD Ryzen 5 7000 series', 'Intel Core i7 / Ultra 7 or AMD Ryzen 7 (H/HX series for laptops)'][L];
        const ram = ['', '8 GB (16 GB if you keep many tabs open)', '16 GB', '16 GB, upgradable to 32 GB', '32 GB'][L];
        const ssd = ['', '512 GB NVMe SSD', '512 GB NVMe SSD', '512 GB – 1 TB NVMe SSD', '1 TB NVMe SSD'][L];
        const out = [
            ['Processor', cpu], ['RAM', ram + (type === 'laptop' ? ' — check one slot is free for later' : '')], ['Storage', ssd + ' (never a hard disk as the main drive)'],
            ['Graphics', gpu ? (uses.includes('gaming') || uses.includes('cad') ? 'Dedicated NVIDIA RTX 3050 / 4050 or better, 6 GB+' : 'Dedicated GPU helps; at least Intel Iris Xe / Arc or AMD Radeon 680M') : 'Built-in graphics are enough'],
            ['Screen', type === 'laptop' ? (L >= 3 ? '15.6" Full HD IPS, 100% sRGB if you edit photos' : '14" or 15.6" Full HD (1920×1080) IPS — avoid HD 1366×768') : '22"–24" Full HD IPS monitor' + (L >= 3 ? ', 27" QHD for editing' : '')],
            ['Windows', 'Windows 11 Home, genuine (pre-installed on new laptops); MS Office is extra unless included'],
            ['Ports', 'USB-C, 2× USB-A, HDMI' + (uses.includes('cctv') || uses.includes('tally') ? ', Ethernet (LAN) port' : '') + ', headphone jack'],
            ['Battery', type === 'laptop' ? (form.elements.carry.checked ? '50 Wh or more, under 1.6 kg' : '40 Wh or more') : 'A 600 VA – 1 kVA UPS (power cuts can damage a desktop)'],
            ['Warranty', years >= 5 ? '1 year standard + extended warranty or accidental damage cover' : '1 year onsite warranty']
        ];
        const avoid = ['Hard disk (HDD) as the only drive — very slow after a year', '4 GB RAM, even if very cheap', 'Celeron, Pentium, Athlon or Snapdragon "Windows on ARM" for Tally and old printers or software', 'HD (1366×768) screens', 'Unknown brands with no service centre nearby'];
        if (gpu && type === 'laptop') avoid.push('Thin "U-series" laptops for long video exports or games — they slow down when hot');
        if (tight) avoid.push('Do not cut SSD or RAM to save money; a slightly older processor is the better trade-off');
        return { uses, out, avoid, type, L };
    }
    let last = null;
    function run() {
        last = spec();
        $('#pbOut').innerHTML = '<p class="t-verdict good">' + (last.type === 'laptop' ? 'Laptop' : 'Desktop') + ' for ' + esc(last.uses.map(u => USE[u].n.toLowerCase()).join(', ')) + '</p>' +
            '<div class="t-table-wrap"><table class="t-table t-items"><tbody>' + last.out.map(r => '<tr><td data-l="Part"><b>' + r[0] + '</b></td><td data-l="Ask for">' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table></div>' +
            '<h3>Avoid</h3><ul class="t-list">' + last.avoid.map(a => '<li><i class="fa-solid fa-xmark" aria-hidden="true"></i>' + esc(a) + '</li>').join('') + '</ul>';
    }
    const text = () => 'My computer needs (' + (last.type) + '):\n' + last.out.map(r => r[0] + ': ' + r[1]).join('\n');
    $('#pbWa').addEventListener('click', () => openWa('Hi Sriparna Infotech, please suggest a ' + last.type + ' with these specs:\n' + text(), 'PC Guide WhatsApp'));
    $('#pbCopy').addEventListener('click', e => copy(text(), e.currentTarget));
    persist(form, 'pcguide'); form.addEventListener('input', run); form.addEventListener('change', run); run();
})();
