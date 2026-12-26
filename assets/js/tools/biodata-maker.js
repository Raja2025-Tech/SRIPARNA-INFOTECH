(function () {
    'use strict';
    const { $, esc, persist, printDoc, loadImage } = window.SIT;
    const form = $('#bdForm'); if (!form) return;
    let photo = '';
    const g = n => (form.elements[n] ? String(form.elements[n].value || '').trim() : '');
    const kind = () => form.elements.kind.value, bn = () => form.elements.blang.value === 'bn';
    const L = { name: ['Name', 'নাম'], dob: ['Date of Birth', 'জন্ম তারিখ'], tob: ['Time & Place of Birth', 'জন্মের সময় ও স্থান'], height: ['Height', 'উচ্চতা'], religion: ['Religion / Caste', 'ধর্ম / বর্ণ'], gotra: ['Gotra', 'গোত্র'], rashi: ['Rashi / Nakshatra', 'রাশি / নক্ষত্র'], edu: ['Education', 'শিক্ষাগত যোগ্যতা'], job: ['Occupation', 'পেশা'], income: ['Income', 'আয়'], father: ["Father's Name & Occupation", 'পিতার নাম ও পেশা'], mother: ["Mother's Name & Occupation", 'মাতার নাম ও পেশা'], siblings: ['Brothers / Sisters', 'ভাই / বোন'], address: ['Address', 'ঠিকানা'], phone: ['Contact', 'যোগাযোগ'], about: ['About', 'নিজের সম্পর্কে'], expect: ['Partner Expectations', 'পাত্র/পাত্রী সম্পর্কে প্রত্যাশা'] };
    const lab = k => L[k][bn() ? 1 : 0];
    const lines = s => s.split('\n').map(x => x.trim()).filter(Boolean);
    function sync() { form.querySelectorAll('[data-k]').forEach(el => { el.hidden = el.dataset.k !== kind(); }); render(); }
    function cvHtml() {
        const sec = (t, body) => body ? '<section><h2>' + t + '</h2>' + body + '</section>' : '';
        const list = s => { const l = lines(s); return l.length ? '<ul>' + l.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : ''; };
        const rows = s => { const l = lines(s); return l.length ? l.map(x => { const p = x.split('|').map(y => esc(y.trim())); return '<div class="row"><b>' + (p[0] || '') + '</b><span>' + (p.slice(1).join(' · ')) + '</span></div>'; }).join('') : ''; };
        return '<header>' + (photo ? '<img class="ph" src="' + photo + '" alt="">' : '') + '<div><h1>' + esc(g('cname') || 'Your Name') + '</h1><p class="role">' + esc(g('crole')) + '</p><p class="ct">' + [g('cphone'), g('cemail'), g('caddr')].filter(Boolean).map(esc).join(' · ') + '</p></div></header>' +
            sec('Career Objective', g('cobj') ? '<p>' + esc(g('cobj')) + '</p>' : '') + sec('Work Experience', rows(g('cexp'))) + sec('Education', rows(g('cedu'))) + sec('Skills', list(g('cskill'))) +
            sec('Languages', g('clang') ? '<p>' + esc(g('clang')) + '</p>' : '') + sec('Personal Details', list(g('cpers'))) +
            '<section class="decl"><h2>Declaration</h2><p>I hereby declare that the above information is true to the best of my knowledge.</p><div class="sig"><span>Place: ' + esc(g('cplace')) + '<br>Date: ' + new Date().toLocaleDateString('en-GB') + '</span><span>(' + esc(g('cname')) + ')</span></div></section>';
    }
    function bioHtml() {
        const f = ['name', 'dob', 'tob', 'height', 'religion', 'gotra', 'rashi', 'edu', 'job', 'income', 'father', 'mother', 'siblings', 'address', 'phone'].filter(k => g('b' + k));
        return '<div class="om">' + esc(g('btop') || (bn() ? '|| শ্রী শ্রী গণেশায় নমঃ ||' : '|| Shree Ganeshay Namah ||')) + '</div><h1 class="bt">' + (bn() ? 'বিবাহের বায়োডাটা' : 'Marriage Biodata') + '</h1>' +
            (photo ? '<img class="ph big" src="' + photo + '" alt="">' : '') + '<table>' + f.map(k => '<tr><th>' + lab(k) + '</th><td>' + esc(g('b' + k)).replace(/\n/g, '<br>') + '</td></tr>').join('') + '</table>' +
            (g('babout') ? '<h2>' + lab('about') + '</h2><p>' + esc(g('babout')) + '</p>' : '') + (g('bexpect') ? '<h2>' + lab('expect') + '</h2><p>' + esc(g('bexpect')) + '</p>' : '');
    }
    const THEME = { classic: '#1e3a8a', modern: '#0f766e', elegant: '#9f1239', mono: '#111827' };
    function css() {
        const c = THEME[g('theme')] || '#1e3a8a';
        return 'body{font-size:10.5pt;line-height:1.5}h1{margin:0;font-size:22pt;color:' + c + '}h2{font-size:11.5pt;color:' + c + ';border-bottom:1.5px solid ' + c + ';padding-bottom:3px;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.04em}header{display:flex;gap:16px;align-items:center;border-bottom:3px solid ' + c + ';padding-bottom:10px}.role{margin:2px 0;font-weight:700;color:#334155}.ct{margin:0;color:#475569;font-size:9.5pt}' +
            '.ph{width:100px;height:120px;object-fit:cover;border:2px solid ' + c + ';border-radius:4px}.ph.big{float:right;width:130px;height:160px;margin:0 0 10px 14px}ul{margin:0;padding-left:18px}.row{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px dotted #cbd5e1}.row span{text-align:right;color:#334155}' +
            '.sig{display:flex;justify-content:space-between;margin-top:30px}.om{text-align:center;color:' + c + ';font-weight:700}.bt{text-align:center;margin:6px 0 14px;font-size:20pt}table{border-collapse:collapse;width:auto}th{text-align:left;vertical-align:top;padding:5px 14px 5px 0;color:' + c + ';white-space:nowrap;font-weight:700}td{padding:5px 0}' +
            (g('theme') === 'elegant' ? '.sheet{border:3px double ' + c + ';padding:12mm}' : '');
    }
    function render() { const h = kind() === 'cv' ? cvHtml() : bioHtml(); $('#bdPv').innerHTML = '<style>.bd-doc{all:initial;display:block;font-family:Arial,"Noto Sans Bengali","Nirmala UI",sans-serif;color:#111}' + css().replace(/(^|\})([^{}@]+)\{/g, (m, a, sel) => a + sel.split(',').map(s => '.bd-doc ' + s.trim().replace('body', '').replace('.sheet', '')).join(',') + '{') + '</style><div class="bd-doc">' + h + '</div>'; }
    $('#bdPhoto').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) { photo = ''; return render(); } let img; try { img = await loadImage(f); } catch (er) { return; } const c = document.createElement('canvas'), k = Math.min(1, 500 / img.naturalWidth); c.width = img.naturalWidth * k; c.height = img.naturalHeight * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); photo = c.toDataURL('image/jpeg', 0.88); try { localStorage.setItem('sit:bdphoto', photo); } catch (er) {} render(); });
    $('#bdPhotoX').addEventListener('click', () => { photo = ''; try { localStorage.removeItem('sit:bdphoto'); } catch (e) {} $('#bdPhoto').value = ''; render(); });
    $('#bdPrint').addEventListener('click', () => printDoc((kind() === 'cv' ? 'CV - ' + g('cname') : 'Biodata - ' + g('bname')) || 'Document', css(), kind() === 'cv' ? cvHtml() : bioHtml(), { lang: bn() ? 'bn' : 'en' }));
    persist(form, 'biodata');
    try { photo = localStorage.getItem('sit:bdphoto') || ''; } catch (e) {}
    form.addEventListener('input', sync); form.addEventListener('change', sync); sync();
})();
