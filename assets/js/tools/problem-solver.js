/* Device Problem Solver: device → problem → safe steps one at a time →
   solved, or a booking message that lists everything already tried. */
(function () {
    'use strict';
    const { $, esc, openWa, event } = window.SIT;
    const DATA = window.SIPS || [];
    const stage = $('#psStage'), trail = $('#psTrail'), back = $('#psBack'), restart = $('#psRestart');
    if (!stage) return;
    let dev = null, prob = null, step = 0, tried = [], history = [];

    const icon = c => '<i class="' + c + '" aria-hidden="true"></i>';
    function setTrail() {
        const parts = [];
        if (dev) parts.push(dev.name);
        if (prob) parts.push(prob.name);
        trail.innerHTML = parts.map(p => '<span>' + esc(p) + '</span>').join('');
        back.hidden = !history.length; restart.hidden = !dev;
    }
    function go(fn) { history.push({ dev, prob, step, tried: tried.slice() }); fn(); render(); }
    function focusStage() { const h = stage.querySelector('h2, h3'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } stage.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }

    function render(initial) {
        setTrail();
        if (!dev) {
            stage.innerHTML = '<h2>Which device has the problem?</h2><p class="t-sub" lang="bn">কোন জিনিসে সমস্যা?</p><div class="t-devices">' +
                DATA.map((d, i) => '<button type="button" class="t-device" data-i="' + i + '">' + icon(d.icon) + esc(d.name) + '<small lang="bn">' + esc(d.bn) + '</small></button>').join('') + '</div>';
            stage.querySelectorAll('.t-device').forEach(b => b.addEventListener('click', () => go(() => { dev = DATA[+b.dataset.i]; })));
        } else if (!prob) {
            stage.innerHTML = '<h2>What is happening with your ' + esc(dev.name.toLowerCase()) + '?</h2><p class="t-sub" lang="bn">কী সমস্যা হচ্ছে?</p><div class="t-options">' +
                dev.problems.map((p, i) => '<button type="button" class="t-option" data-i="' + i + '">' + icon('fa-solid fa-circle-question') + '<span>' + esc(p.name) + '<small lang="bn">' + esc(p.bn) + '</small></span></button>').join('') +
                '<button type="button" class="t-option" data-other="1">' + icon('fa-solid fa-pen') + '<span>Something else<small lang="bn">অন্য সমস্যা</small></span></button></div>';
            stage.querySelectorAll('.t-option').forEach(b => b.addEventListener('click', () => {
                if (b.dataset.other) return go(() => { prob = { id: 'other', name: 'Other problem', steps: [], cause: '' }; step = 0; });
                go(() => { prob = dev.problems[+b.dataset.i]; step = 0; tried = []; });
                event('tool_problem', { device: dev.id, problem: prob.id });
            }));
        } else if (prob.id === 'other' || step >= prob.steps.length) {
            renderBooking(prob.id !== 'other');
        } else if (step === -1) {
            stage.innerHTML = '<div class="t-ok"><strong>Great, glad it is fixed!</strong> If it happens again, come back here or message us — we are open every day.</div>' +
                '<p class="t-sub t-gap" lang="bn">সমস্যা মিটে গেছে, খুব ভালো! আবার হলে আমাদের জানাবেন।</p>';
            event('tool_solved', { device: dev.id, problem: prob.id });
        } else {
            const s = prob.steps[step];
            stage.innerHTML = '<div class="t-stepcard"><div class="t-stepcount">Step ' + (step + 1) + ' of ' + prob.steps.length + '</div><h3>' + esc(s.t) + '</h3><p>' + esc(s.d) + '</p></div>' +
                '<div class="t-actions"><button type="button" class="t-btn primary" id="psFixed">' + icon('fa-solid fa-check') + ' This fixed it</button>' +
                '<button type="button" class="t-btn" id="psNext">' + icon('fa-solid fa-arrow-right') + ' Still not working</button></div>';
            $('#psFixed').addEventListener('click', () => go(() => { tried.push(s.t + ' (fixed it)'); step = -1; }));
            $('#psNext').addEventListener('click', () => go(() => { tried.push(s.t); step++; }));
        }
        if (!initial) focusStage();
    }

    function renderBooking(hasSteps) {
        stage.innerHTML = (hasSteps ? '<p class="t-verdict warn">' + icon('fa-solid fa-screwdriver-wrench') + ' This needs a technician.</p><p class="t-sub">' + esc(prob.cause) + '</p>' :
            '<h2>Tell us what is happening</h2>') +
            '<div class="t-grid"><div class="t-field span-all"><label for="psModel">Brand and model (if you know)</label><input class="f-input" id="psModel" placeholder="e.g. HP 15s laptop, Epson L3250"></div>' +
            '<div class="t-field span-all"><label for="psNote">Anything else we should know?</label><textarea class="f-textarea" id="psNote" rows="3" placeholder="When did it start? Any error message?"></textarea></div>' +
            '<div class="t-field span-all"><label for="psArea">Your area</label><input class="f-input" id="psArea" placeholder="e.g. Nabapally, Madhyamgram"></div></div>' +
            '<div class="t-actions"><button type="button" class="t-btn wa" id="psBook">' + icon('fa-brands fa-whatsapp') + ' Book on WhatsApp</button>' +
            '<a class="t-btn" href="' + dev.service + '">' + icon('fa-solid fa-circle-info') + ' About our ' + esc(dev.name.toLowerCase()) + ' service</a></div>' +
            '<p class="t-note">The message lists your device, the problem and the steps you already tried, so the technician does not repeat them.</p>';
        $('#psBook').addEventListener('click', () => {
            const model = $('#psModel').value.trim(), note = $('#psNote').value.trim(), area = $('#psArea').value.trim();
            const msg = 'Hi Sriparna Infotech, I need help with my ' + dev.name.toLowerCase() + '.\n\n' +
                'Problem: ' + prob.name + (model ? '\nModel: ' + model : '') + (note ? '\nDetails: ' + note : '') +
                (tried.length ? '\n\nAlready tried:\n' + tried.map(t => '• ' + t).join('\n') : '') +
                (area ? '\n\nArea: ' + area : '');
            openWa(msg, 'Problem Solver Booking');
        });
    }

    back.addEventListener('click', () => { const h = history.pop(); if (!h) return; dev = h.dev; prob = h.prob; step = h.step; tried = h.tried; render(); });
    restart.addEventListener('click', () => { dev = prob = null; step = 0; tried = []; history = []; render(); });
    render(true);
})();
