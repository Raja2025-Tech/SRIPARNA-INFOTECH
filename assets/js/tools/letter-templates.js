(function () {
    'use strict';
    const { $, esc, persist, printDoc, copy, download, baseName } = window.SIT;
    const T = window.SILETTERS, form = $('#ltForm'); if (!form || !T) return;
    const lang = () => form.elements.lang.value, tpl = () => T[$('#ltType').value];
    $('#ltType').innerHTML = Object.entries(T).map(([k, t]) => '<option value="' + k + '">' + esc(t.label) + '</option>').join('');
    let edited = false;
    function fields() {
        const t = tpl(), bn = lang() === 'bn', keep = {};
        $('#ltFields').querySelectorAll('input').forEach(i => { keep[i.name] = i.value; });
        $('#ltFields').innerHTML = t.f.map(([k, en, b]) => '<div class="t-field"><label for="lf-' + k + '">' + esc(bn ? b : en) + '</label><input class="f-input" id="lf-' + k + '" name="f_' + k + '"></div>').join('');
        Object.entries(keep).forEach(([n, v]) => { const el = form.elements.namedItem(n); if (el && v) el.value = v; });
        $('#ltToList').innerHTML = t.to.map(x => '<option value="' + esc(x) + '">').join('');
        if (!form.elements.to.value) form.elements.to.value = t.to[0];
    }
    const g = k => { const el = form.elements.namedItem(k); return el && typeof el.value === 'string' ? el.value.trim() : ''; };
    function build() {
        const t = tpl()[lang()], fill = s => s.replace(/\{(\w+)\}/g, (m, k) => g('f_' + k) || g(k) || '……');
        const bn = lang() === 'bn', d = g('date') ? new Date(g('date')).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');
        return [bn ? 'প্রতি,' : 'To,', g('to'), g('org'), g('oaddr'), '', (bn ? 'তারিখ: ' : 'Date: ') + d, '', (bn ? 'বিষয়: ' : 'Subject: ') + fill(t.s), '', fill(t.b), '', bn ? 'বিনীত,' : 'Yours faithfully,', '', '', g('name'), g('addr'), g('phone') ? (bn ? 'ফোন: ' : 'Phone: ') + g('phone') : ''].filter((l, i, a) => l !== undefined && !(l === '' && a[i - 1] === '' && a[i - 2] === '')).join('\n').replace(/\n{4,}/g, '\n\n\n');
    }
    function update() { if (!edited) $('#ltText').value = build(); }
    $('#ltText').addEventListener('input', () => { edited = true; $('#ltReset').hidden = false; });
    $('#ltReset').addEventListener('click', () => { edited = false; $('#ltReset').hidden = true; update(); });
    $('#ltType').addEventListener('change', () => { form.elements.to.value = ''; fields(); edited = false; update(); });
    form.addEventListener('change', e => { if (e.target.name === 'lang') { fields(); edited = false; } update(); });
    form.addEventListener('input', e => { if (e.target.id !== 'ltText') update(); });
    $('#ltPrint').addEventListener('click', () => printDoc('Letter', 'body{font-size:12pt;line-height:1.65}pre{white-space:pre-wrap;font:inherit;margin:0}', '<pre>' + esc($('#ltText').value) + '</pre>', { lang: lang(), margin: '22mm' }));
    $('#ltCopy').addEventListener('click', e => copy($('#ltText').value, e.currentTarget));
    $('#ltWord').addEventListener('click', async () => {
        const blocks = $('#ltText').value.split('\n').map(t => ({ t: 'p', text: t, size: 12, after: 0 }));
        download(await window.SIDOCX.build(blocks, { title: 'Letter', margin: 1440 }), baseName($('#ltType').value + '-letter') + '.docx');
    });
    persist(form, 'letters'); fields(); persist(form, 'letters'); update();
})();
