(function () {
    'use strict';
    const { $, $$, esc, persist, val, openWa } = window.SIT;
    const form = $('#upForm'); if (!form) return;
    const CPU = { old: 0, low: 0, mid1: 1, mid2: 2, unk: 2, new: 3, ryzen: 3 };
    const CPU_NAME = { old: 'Core 1st–3rd gen', low: 'Celeron/Pentium/Atom/A-series', mid1: 'Core 4th–5th gen', mid2: 'Core 6th–7th gen', new: 'Core 8th gen+', ryzen: 'AMD Ryzen', unk: 'not sure' };
    let last = null;
    function run() {
        const dev = val(form, 'dev'), age = +val(form, 'age'), cpuK = val(form, 'cpu'), cpu = CPU[cpuK], ram = +val(form, 'ram'), disk = val(form, 'disk'), use = val(form, 'use');
        const p = k => !!val(form, k);
        $$('.up-laptop', form).forEach(e => { e.hidden = dev !== 'laptop'; });
        const heavy = use === 'heavy' || use === 'game';
        const ups = [], notes = [];
        if (disk !== 'ssd') ups.push(['SSD in place of the hard disk', disk === 'unk' ? 'If it has a hard disk, this is the biggest speed-up you can buy — start-up in under a minute and apps opening several times faster.' : 'The biggest speed-up you can buy — start-up in under a minute and apps opening several times faster. Your Windows and files are moved across.']);
        if (ram && ram < 8) ups.push(['RAM to 8 GB', ram <= 2 ? 'At 2 GB Windows barely runs. 8 GB is the comfortable minimum today.' : '4 GB fills up with just a browser and Windows. 8 GB stops the freezing when many tabs are open.']);
        if (ram === 8 && heavy) ups.push(['RAM to 16 GB', 'Editing, design and games run smoother with 16 GB.']);
        if (p('pHeat')) ups.push(['Cleaning and fresh thermal paste', 'Dust and dried paste make it hot, loud and slow. A service brings temperatures down.']);
        if (dev === 'laptop' && p('pBatt')) ups.push(['New battery', 'Batteries wear out in 2–4 years; a new one restores unplugged use.']);
        if (p('pBroken')) ups.push(['Repair the damaged part', 'Screens, keyboards and hinges can usually be replaced; the cost depends on the model.']);
        if (!ram) notes.push('Check RAM in Settings → System → About ("Installed RAM").');
        if (cpuK === 'unk') notes.push('Check the processor in Settings → System → About for a firmer answer.');

        let score = cpu * 2 - Math.max(0, age - 5) - (heavy ? 2 : 0) - (p('pBroken') ? 1 : 0) - (dev === 'laptop' && p('pBatt') && p('pBroken') ? 1 : 0);
        let verdict, cls;
        if (cpu === 0 && (heavy || age >= 7)) { verdict = 'Buy new. The processor is too old for what you need, so upgrades will not fix the slowness.'; cls = 'bad'; }
        else if (cpu === 0) { verdict = 'Only worth a small upgrade for light use. An SSD can give it a couple more years for browsing and documents, but plan for a new one.'; cls = 'warn'; }
        else if (heavy && cpu < 3) { verdict = 'For editing or gaming, buy new. This processor will hold you back even after upgrades.'; cls = 'bad'; }
        else if (score >= 3 || (cpu >= 2 && !heavy)) { verdict = ups.length ? 'Upgrade it. These upgrades should make it feel close to new for your use.' : 'Keep it. Your hardware is fine — the slowness is probably software, which a clean-up fixes.'; cls = 'good'; }
        else { verdict = 'Upgrade is worth it if you want 2–3 more years, mainly with an SSD and 8 GB RAM.'; cls = 'warn'; }
        if (cpu > 0 && cpu < 3 && cpuK !== 'ryzen') notes.push('Intel 7th gen and older cannot officially run Windows 11, and Windows 10 no longer gets free security updates. It still works, but for banking and office use on the internet a newer machine is safer.');
        if (p('pWin') && cpu === 3) notes.push('Your processor supports Windows 11. The block is usually TPM or Secure Boot turned off in the BIOS, which a technician can switch on.');
        if (!ups.length && cls !== 'bad') ups.push(['Software clean-up', 'Remove startup apps and junk, update drivers and check for malware.']);

        $('#upOut').innerHTML = '<p class="t-verdict ' + cls + '">' + esc(verdict) + '</p>' +
            (cls !== 'bad' || ups.length ? '<h3>' + (cls === 'bad' ? 'If you keep it anyway' : 'What to ask for') + '</h3><ul class="t-list">' + ups.map(u => '<li><i class="fa-solid fa-circle-check" aria-hidden="true"></i><span><strong>' + esc(u[0]) + '.</strong> ' + esc(u[1]) + '</span></li>').join('') + '</ul>' : '') +
            (notes.length ? '<ul class="t-list">' + notes.map(n => '<li><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>' + esc(n) + '</span></li>').join('') + '</ul>' : '') +
            (cls === 'bad' ? '<p class="t-note">Buying new? For ' + (use === 'office' ? 'office and Tally' : use === 'basic' ? 'everyday use' : 'editing or gaming') + ' look for at least: ' + (heavy ? 'Core i5/Ryzen 5 (recent), 16 GB RAM, 512 GB SSD, dedicated graphics' : 'Core i3/Ryzen 3 (recent), 8 GB RAM, 512 GB SSD') + '. Avoid any computer with a hard disk only.</p>' : '');
        last = { dev, age, cpuK, ram, disk, use, ups, verdict };
    }
    persist(form, 'upgrade');
    form.addEventListener('input', run);
    $('#upWa').addEventListener('click', () => {
        if (!last) return;
        const t = 'Hi Sriparna Infotech, I used your upgrade advisor.\n\nDevice: ' + last.dev + ', about ' + last.age + ' years old\nProcessor: ' + CPU_NAME[last.cpuK] + '\nRAM: ' + (last.ram ? last.ram + ' GB' : 'not sure') + '\nStorage: ' + last.disk.toUpperCase() + '\n\nSuggested: ' + last.ups.map(u => u[0]).join(', ') + '\n\nPlease tell me the cost.';
        openWa(t, 'Upgrade Advisor WhatsApp');
    });
    run();
})();
