/* DS Bridging Bootcamp — client JS: search, progress, mobile menu, reveal, copy, toc-spy */
(function () {
  // ---- reading progress (top bar) ----
  var rp = document.getElementById('read-progress');
  if (rp) {
    function updRP(){ var h=document.documentElement, st=h.scrollTop||document.body.scrollTop, sh=h.scrollHeight-h.clientHeight; rp.style.width=(sh? (st/sh*100):0)+'%'; }
    document.addEventListener('scroll', updRP, {passive:true}); updRP();
  }
  // ---- back-to-top ----
  var btt = document.getElementById('back-to-top');
  if (!btt) { btt=document.createElement('button'); btt.id='back-to-top'; btt.setAttribute('aria-label','Back to top'); btt.textContent='↑'; document.body.appendChild(btt); }
  btt.addEventListener('click', function(){ window.scrollTo({top:0,behavior:'smooth'}); });
  window.addEventListener('scroll', function(){ if(window.scrollY>500) btt.classList.add('show'); else btt.classList.remove('show'); }, {passive:true});
  // ---- reveal on scroll ----
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && reveals.length){
    var io=new IntersectionObserver(function(ents){ ents.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('visible'); io.unobserve(e.target); }}); },{threshold:.12});
    reveals.forEach(function(el){ io.observe(el); });
  } else { reveals.forEach(function(el){ el.classList.add('visible'); }); }
  // auto-add reveal to roadmap phases / how boxes / cards if not already
  document.querySelectorAll('.phase,.how-box,.proof-card,.stat').forEach(function(el,i){ if(!el.classList.contains('reveal')){ el.classList.add('reveal'); el.style.transitionDelay=(i%4*.06)+'s'; if('IntersectionObserver' in window){ io.observe(el);} else el.classList.add('visible'); }});

  // ---- copy code buttons ----
  document.querySelectorAll('.codecell').forEach(function(cell){
    var pre=cell.querySelector('pre.code code'); if(!pre) return;
    var btn=document.createElement('button'); btn.className='copy-btn'; btn.textContent='Copy';
    btn.addEventListener('click', function(){
      var txt=pre.textContent;
      if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(function(){ ok(); }); } else { var ta=document.createElement('textarea'); ta.value=txt; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy'); ok();}catch(e){} ta.remove(); }
      function ok(){ btn.textContent='Copied!'; btn.classList.add('copied'); setTimeout(function(){ btn.textContent='Copy'; btn.classList.remove('copied');},1600); }
    });
    cell.appendChild(btn);
  });

  // ---- mobile menu (off-canvas sidebar + dimming overlay) ----
  var toggle = document.getElementById('menu-toggle');
  var sidebar = document.getElementById('sidebar');
  var overlay = document.getElementById('sidebar-overlay');
  if (toggle && sidebar) {
    function openMenu() {
      sidebar.classList.add('open');
      if (overlay) overlay.classList.add('show');
      document.body.classList.add('menu-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.innerHTML = '\u2715';
    }
    function closeMenu() {
      sidebar.classList.remove('open');
      if (overlay) overlay.classList.remove('show');
      document.body.classList.remove('menu-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.innerHTML = '\u2630';
    }
    toggle.setAttribute('aria-label', 'Toggle navigation menu');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', function () { if (sidebar.classList.contains('open')) closeMenu(); else openMenu(); });
    if (overlay) overlay.addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    document.querySelectorAll('.nav-item').forEach(function (a) { a.addEventListener('click', closeMenu); });
    window.addEventListener('resize', function () { if (window.innerWidth > 900) closeMenu(); });
  }

  // ---- build in-page table of contents from H2s ----
  var toc = document.getElementById('lesson-toc');
  if (toc) {
    var heads = document.querySelectorAll('.lesson-wrap h2');
    if (heads.length >= 3) {
      var html = '<div class="toc-title">On this page</div><ul>';
      heads.forEach(function (h, i) {
        if (!h.id) h.id = 'sec-' + i;
        html += '<li><a href="#' + h.id + '">' + h.textContent + '</a></li>';
      });
      toc.innerHTML = html + '</ul>';
      // scroll-spy for toc
      var tocLinks = toc.querySelectorAll('a');
      var headArr = Array.prototype.slice.call(heads);
      function spy(){
        var y = window.scrollY + 120, cur=null;
        headArr.forEach(function(h){ if(h.getBoundingClientRect().top + window.scrollY <= y) cur=h.id; });
        tocLinks.forEach(function(a){ a.classList.toggle('active', a.getAttribute('href')==='#'+cur); });
      }
      document.addEventListener('scroll', spy, {passive:true}); spy();
    }
  }

  // ---- progress: mark visited modules (sidebar + home cards) ----
  var KEY = 'dsb_progress';
  function getProgress() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function setProgress(p) { localStorage.setItem(KEY, JSON.stringify(p)); }
  var active = document.querySelector('.nav-item.active');
  if (active) { var slug = active.getAttribute('data-slug'); var p = getProgress(); p[slug] = Date.now(); setProgress(p); }
  var prog = getProgress();
  document.querySelectorAll('.nav-item').forEach(function (a) { if (prog[a.getAttribute('data-slug')]) a.classList.add('done'); });
  document.querySelectorAll('.card[data-slug]').forEach(function (c) { if (prog[c.getAttribute('data-slug')]) c.classList.add('done'); });
  var pbox = document.getElementById('progress');
  if (pbox) {
    var total = parseInt(pbox.getAttribute('data-total'), 10) || 0;
    var done = Object.keys(getProgress()).filter(function (k) { return prog[k]; }).length;
    if (total > 0) {
      var pct = Math.round((done / total) * 100);
      var fill = document.getElementById('progress-fill');
      var count = document.getElementById('progress-count');
      if (fill) fill.style.width = pct + '%';
      if (count) count.textContent = done;
      pbox.hidden = false;
      pbox.setAttribute('title', done + ' of ' + total + ' modules visited (' + pct + '%)');
    }
  }

  // ---- search ----
  var input = document.getElementById('search');
  var results = document.getElementById('search-results');
  if (input && results) {
    var index = [];
    fetch('/assets/search-index.json').then(function (r) { return r.json(); }).then(function (d) { index = d; }).catch(function () {});
    function run(q) {
      q = q.trim().toLowerCase();
      if (q.length < 2) { results.style.display = 'none'; return; }
      var terms = q.split(/\s+/);
      var scored = index.map(function (item) {
        var hay = (item.title + ' ' + item.label + ' ' + item.text).toLowerCase();
        var score = 0;
        terms.forEach(function (t) {
          if (item.title.toLowerCase().indexOf(t) >= 0) score += 5;
          if (item.label.toLowerCase().indexOf(t) >= 0) score += 4;
          var m = hay.split(t).length - 1;
          score += Math.min(m, 8);
        });
        return { item: item, score: score };
      }).filter(function (x) { return x.score > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
      if (!scored.length) { results.innerHTML = '<a>No matches</a>'; results.style.display = 'block'; return; }
      results.innerHTML = scored.map(function (x) {
        return '<a href="/lessons/' + x.item.slug + '.html">' + x.item.emoji + ' ' + x.item.label + ' <span class="sr-num">· Module ' + x.item.num + '</span></a>';
      }).join('');
      results.style.display = 'block';
    }
    var tmr=null;
    input.addEventListener('input', function () { clearTimeout(tmr); tmr=setTimeout(function(){ run(input.value); },120); });
    input.addEventListener('focus', function () { if (input.value) run(input.value); });
    document.addEventListener('click', function (e) { if (!results.contains(e.target) && e.target !== input) results.style.display = 'none'; });
    document.addEventListener('keydown', function (e) { if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); } });
  }
  if (window.Prism) { window.Prism.highlightAll(); }
})();

/* =====================================================================
   LEARN-OS — theme toggle, command palette (Ctrl/⌘+K), glossary
   tooltips, sidebar tools nav, streaks, continue-learning, PWA,
   keyboard shortcuts. All enhancements are injected here so lesson
   pages need zero HTML changes.
   ===================================================================== */
(function () {
  'use strict';
  var LS_THEME = 'dsb_theme', LS_PROG = 'dsb_progress', LS_STREAK = 'dsb_streak';
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch ( e ) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch ( e ) {} }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  /* ---------------- theme ---------------- */
  var root = document.documentElement;
  var theme = lsGet(LS_THEME, null) || 'dark';
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === 'light' ? '#f6f7fb' : '#7c5cff';
    document.querySelectorAll('.theme-toggle').forEach(function (b) {
      b.innerHTML = t === 'light' ? '🌙 <span class="tt-label">Dark</span>' : '☀️ <span class="tt-label">Light</span>';
      b.setAttribute('aria-label', 'Switch to ' + (t === 'light' ? 'dark' : 'light') + ' theme');
    });
  }
  function toggleTheme() {
    theme = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    lsSet(LS_THEME, theme); applyTheme(theme);
  }
  applyTheme(theme);
  function makeThemeBtn() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'theme-toggle';
    b.addEventListener('click', toggleTheme);
    return b;
  }
  // inject toggle: home topnav / lesson sidebar / tool page nav
  var tnLinks = document.querySelector('.topnav .topnav-links');
  if (tnLinks && !tnLinks.querySelector('.theme-toggle')) {
    var cta = tnLinks.querySelector('.topnav-cta');
    var tb = makeThemeBtn(); tb.classList.add('tn-palette-hide-mobile');
    if (cta) tnLinks.insertBefore(tb, cta); else tnLinks.appendChild(tb);
  }
  var tnav = document.querySelector('.toolnav .tn-right');
  if (tnav && !tnav.querySelector('.theme-toggle')) tnav.appendChild(makeThemeBtn());
  var sidebar = document.getElementById('sidebar');

  /* ---------------- PWA head injections + service worker ---------------- */
  if (!document.querySelector('link[rel="manifest"]')) {
    var ml = document.createElement('link'); ml.rel = 'manifest'; ml.href = '/manifest.json';
    document.head.appendChild(ml);
  }
  if (!document.querySelector('meta[name="theme-color"]')) {
    var mc = document.createElement('meta'); mc.name = 'theme-color';
    mc.content = theme === 'light' ? '#f6f7fb' : '#7c5cff'; document.head.appendChild(mc);
  }
  if (!document.querySelector('link[rel="apple-touch-icon"]')) {
    var ai = document.createElement('link'); ai.rel = 'apple-touch-icon';
    ai.href = '/assets/icons/icon-180.png'; document.head.appendChild(ai);
  }
  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || ['localhost', '127.0.0.1'].indexOf(location.hostname) >= 0)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  /* ---------------- streaks ---------------- */
  function dayStr(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var streak = lsGet(LS_STREAK, { last: '', count: 0 });
  var today = dayStr(new Date());
  if (streak.last !== today) {
    var yest = dayStr(new Date(Date.now() - 864e5));
    streak.count = (streak.last === yest) ? (streak.count || 0) + 1 : 1;
    streak.last = today; lsSet(LS_STREAK, streak);
  }
  var streakChip = document.createElement('div');
  streakChip.className = 'streak-chip';
  streakChip.innerHTML = '🔥 <b>' + streak.count + '</b>&nbsp;day streak' + (streak.count > 1 ? '' : ' — come back tomorrow!');
  if (sidebar) {
    var navFoot = sidebar.querySelector('.nav-foot');
    if (navFoot) sidebar.insertBefore(streakChip, navFoot);
  }
  var heroBadges = document.querySelector('.hero-badges');
  if (heroBadges) {
    var hs = document.createElement('span');
    hs.id = 'hero-streak'; hs.textContent = '🔥 ' + streak.count + '-day streak';
    heroBadges.appendChild(hs);
  }

  /* ---------------- sidebar tools group ---------------- */
  var TOOLS = [
    { href: '/glossary.html', emoji: '📖', label: 'Glossary (242 terms)' },
    { href: '/flashcards.html', emoji: '🃏', label: 'Flashcards (spaced repetition)' },
    { href: '/interview.html', emoji: '🎤', label: 'Interview Simulator' },
    { href: '/projects.html', emoji: '🛠️', label: 'Capstone Projects' },
    { href: '/certificate.html', emoji: '🎓', label: 'Certificate' }
  ];
  if (sidebar && !sidebar.querySelector('.nav-tools')) {
    var tools = document.createElement('div');
    tools.className = 'nav-tools';
    tools.innerHTML = '<div class="nav-tools-h">Tools</div>' + TOOLS.map(function (t) {
      return '<a class="nav-tool" href="' + t.href + '"><span class="nt-emoji">' + t.emoji + '</span>' + t.label + '</a>';
    }).join('');
    var nf2 = sidebar.querySelector('.nav-foot');
    if (nf2) sidebar.insertBefore(tools, nf2); else sidebar.appendChild(tools);
    sidebar.insertBefore(makeThemeBtn(), nf2 || null);
  }

  /* ---------------- command palette ---------------- */
  var glossaryCache = null, searchCache = null;
  function loadGlossary() {
    if (glossaryCache) return Promise.resolve(glossaryCache);
    return fetch('/assets/glossary.json').then(function (r) { return r.json(); })
      .then(function (d) { glossaryCache = d; return d; }).catch(function () { return []; });
  }
  function loadLessons() {
    if (searchCache) return Promise.resolve(searchCache);
    return fetch('/assets/search-index.json').then(function (r) { return r.json(); })
      .then(function (d) { searchCache = d; return d; }).catch(function () { return []; });
  }
  function fuzzy(q, text) {
    q = q.toLowerCase(); text = (text || '').toLowerCase();
    var i = text.indexOf(q);
    if (i >= 0) return { score: 100 - i * 0.1 + (i === 0 ? 12 : 0), start: i, len: q.length };
    var qi = 0, first = -1, last = -1;
    for (var ti = 0; ti < text.length && qi < q.length; ti++) {
      if (text[ti] === q[qi]) { if (first < 0) first = ti; last = ti; qi++; }
    }
    if (qi < q.length) return null;
    return { score: 46 - (last - first + 1) * 0.25 - first * 0.05, start: first, len: -1 };
  }
  function hl(text, m) {
    if (!m || m.len < 0) return text.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
    var s = text.slice(0, m.start), mid = text.slice(m.start, m.start + m.len), e = text.slice(m.start + m.len);
    function x(t) { return t.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    return x(s) + '<mark>' + x(mid) + '</mark>' + x(e);
  }

  var overlay = null, inputEl = null, resultsEl = null, flat = [], activeIdx = 0;
  function buildPalette() {
    overlay = document.createElement('div');
    overlay.className = 'cmdk-overlay'; overlay.hidden = true;
    overlay.innerHTML =
      '<div class="cmdk" role="dialog" aria-modal="true" aria-label="Command palette">' +
        '<div class="cmdk-input-row">' +
          '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
          '<input id="cmdk-input" type="text" placeholder="Search lessons, glossary terms, actions…" autocomplete="off" spellcheck="false">' +
          '<button class="cmdk-esc" type="button" id="cmdk-close">ESC</button>' +
        '</div>' +
        '<div id="cmdk-results"></div>' +
        '<div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div>' +
      '</div>';
    document.body.appendChild(overlay);
    inputEl = overlay.querySelector('#cmdk-input');
    resultsEl = overlay.querySelector('#cmdk-results');
    overlay.querySelector('#cmdk-close').addEventListener('click', closePalette);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closePalette(); });
    inputEl.addEventListener('input', function () { render(inputEl.value); });
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); activate(activeIdx); }
      else if (e.key === 'Escape') { closePalette(); }
    });
  }
  function paletteActions() {
    var prog = lsGet(LS_PROG, {});
    var doneCount = Object.keys(prog).filter(function (k) { return prog[k]; }).length;
    var acts = [
      { emoji: '🏠', title: 'Go to Home', sub: 'Landing page', url: '/index.html' },
      { emoji: '🚀', title: 'Start Module 0 — Python from Zero', sub: 'Begin the bootcamp', url: '/lessons/0_absolute_basics_python.html' },
      { emoji: '📖', title: 'Glossary', sub: '242 terms, A→Z', url: '/glossary.html' },
      { emoji: '🃏', title: 'Flashcards', sub: 'Spaced repetition decks', url: '/flashcards.html' },
      { emoji: '🎤', title: 'Interview Simulator', sub: 'Mock interview + rapid fire', url: '/interview.html' },
      { emoji: '🛠️', title: 'Capstone Projects', sub: 'Portfolio builders', url: '/projects.html' },
      { emoji: '🎓', title: 'Certificate', sub: doneCount + '/24 modules visited', url: '/certificate.html' },
      { emoji: theme === 'light' ? '🌙' : '☀️', title: 'Toggle theme', sub: 'Switch light/dark', action: toggleTheme },
      { emoji: '⌨️', title: 'Keyboard shortcuts', sub: 'Show help', action: function () { showKbd(); } },
      { emoji: '🐙', title: 'GitHub repository', sub: 'Kaks753/DS_bridging', url: 'https://github.com/Kaks753/DS_bridging' }
    ];
    // continue-learning action
    if (doneCount > 0 && doneCount < 24) {
      var lastSlug = null, lastTs = 0;
      Object.keys(prog).forEach(function (k) {
        var ts = (typeof prog[k] === 'number') ? prog[k] : 0;
        if (ts >= lastTs) { lastTs = ts; lastSlug = k; }
      });
      if (lastSlug) {
        var lab = null;
        (searchCache || []).forEach(function (l) { if (l.slug === lastSlug) lab = l.label; });
        acts.splice(1, 0, { emoji: '▶️', title: 'Continue: ' + (lab || lastSlug), sub: 'Pick up where you left off', url: '/lessons/' + lastSlug + '.html' });
      }
    }
    return acts;
  }
  function render(q) {
    q = (q || '').trim();
    var items = [];
    var acts = paletteActions();
    if (!q) {
      acts.slice(0, 7).forEach(function (a) { items.push({ kind: 'Actions', emoji: a.emoji, title: a.title, sub: a.sub, url: a.url, action: a.action, score: 0 }); });
    } else {
      acts.forEach(function (a) {
        var m = fuzzy(q, a.title + ' ' + (a.sub || ''));
        if (m) items.push({ kind: 'Actions', emoji: a.emoji, title: a.title, sub: a.sub, url: a.url, action: a.action, score: m.score + 4 });
      });
    }
    var pending = [];
    if (q) {
      (searchCache || []).forEach(function (l) {
        var m = fuzzy(q, l.title + ' ' + l.label);
        if (m) pending.push({ kind: 'Lessons', emoji: l.emoji, title: l.label, sub: 'Module ' + l.num + ' · lesson', url: '/lessons/' + l.slug + '.html', score: m.score + 8, hl: hl(l.label, m) });
      });
    }
    if (q) {
      (glossaryCache || []).forEach(function (g) {
        var m = fuzzy(q, g.term);
        if (m) pending.push({ kind: 'Glossary', emoji: '📖', title: g.term, sub: (g.def || '').slice(0, 80), url: '/glossary.html#' + g.slug, score: m.score + 2, hl: hl(g.term, m) });
      });
    }
    var lessonsReady = !q || searchCache, glossReady = !q || glossaryCache;
    if ((!lessonsReady || !glossReady) && q) {
      Promise.all([loadLessons(), loadGlossary()]).then(function () { if (inputEl.value.trim() === q) render(q); });
    }
    // lessons first, then glossary — each ranked by score (keeps groups contiguous)
    var les = pending.filter(function (x) { return x.kind === 'Lessons'; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 7);
    var glo = pending.filter(function (x) { return x.kind === 'Glossary'; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 6);
    items = items.concat(les, glo);
    // group rendering
    flat = items; activeIdx = 0;
    if (!items.length) {
      resultsEl.innerHTML = '<div class="cmdk-empty">No matches' + (q ? ' for “' + q.replace(/[<>&]/g, '') + '”' : '') + '</div>';
      return;
    }
    var html = '', lastKind = '', gi = 0;
    items.forEach(function (it, i) {
      if (it.kind !== lastKind) { html += '<div class="cmdk-group">' + it.kind + '</div>'; lastKind = it.kind; }
      html += '<button class="cmdk-item' + (i === 0 ? ' active' : '') + '" data-i="' + i + '" type="button">' +
        '<span class="ci-emoji">' + it.emoji + '</span>' +
        '<span class="ci-main"><span class="ci-title">' + (it.hl || it.title.replace(/[<>&]/g, '')) + '</span>' +
        (it.sub ? '<span class="ci-sub">' + it.sub.replace(/[<>&]/g, '') + '</span>' : '') + '</span>' +
        '<span class="ci-kind">' + it.kind.slice(0, 1) + '</span></button>';
    });
    resultsEl.innerHTML = html;
    resultsEl.querySelectorAll('.cmdk-item').forEach(function (b) {
      b.addEventListener('click', function () { activate(+b.getAttribute('data-i')); });
      b.addEventListener('mousemove', function () { setActive(+b.getAttribute('data-i')); });
    });
  }
  function setActive(i) {
    activeIdx = i;
    var btns = resultsEl.querySelectorAll('.cmdk-item');
    btns.forEach(function (b, bi) { b.classList.toggle('active', bi === i); });
    if (btns[i]) btns[i].scrollIntoView({ block: 'nearest' });
  }
  function move(d) {
    if (!flat.length) return;
    setActive((activeIdx + d + flat.length) % flat.length);
  }
  function activate(i) {
    var it = flat[i]; if (!it) return;
    if (it.action) { it.action(); closePalette(); return; }
    if (it.url) { location.href = it.url; }
  }
  function openPalette() {
    if (!overlay) buildPalette();
    overlay.hidden = false;
    inputEl.value = ''; render('');
    setTimeout(function () { inputEl.focus(); }, 30);
    loadLessons(); loadGlossary();
    document.body.style.overflow = 'hidden';
  }
  function closePalette() {
    if (overlay) overlay.hidden = true;
    document.body.style.overflow = '';
  }
  window.DSB = { openPalette: openPalette, toggleTheme: toggleTheme };

  // palette trigger buttons + global hotkey
  function makePaletteBtn() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'palette-trigger';
    b.innerHTML = '🔍 Search… <kbd>Ctrl K</kbd>';
    b.addEventListener('click', openPalette);
    return b;
  }
  if (sidebar && !sidebar.querySelector('.palette-trigger')) {
    var sb = sidebar.querySelector('.search-box');
    if (sb) { var pb = makePaletteBtn(); pb.classList.add('tn-palette-hide-mobile'); sb.appendChild(pb); }
  }
  if (tnLinks && !tnLinks.querySelector('.palette-trigger')) {
    var cta2 = tnLinks.querySelector('.topnav-cta');
    var pb2 = makePaletteBtn(); pb2.classList.add('tn-palette-hide-mobile');
    if (cta2) tnLinks.insertBefore(pb2, cta2); else tnLinks.appendChild(pb2);
  }
  if (tnav && !tnav.querySelector('.palette-trigger')) {
    var pb3 = makePaletteBtn(); pb3.classList.add('tn-palette-hide-mobile'); tnav.insertBefore(pb3, tnav.firstChild);
  }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (overlay && !overlay.hidden) closePalette(); else openPalette();
    }
  });

  /* ---------------- keyboard shortcuts help ---------------- */
  var kbdOverlay = null;
  function showKbd() {
    if (!kbdOverlay) {
      kbdOverlay = document.createElement('div');
      kbdOverlay.className = 'kbd-overlay'; kbdOverlay.hidden = true;
      kbdOverlay.innerHTML =
        '<div class="kbd-panel" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">' +
        '<h3>⌨️ Keyboard shortcuts</h3>' +
        '<div class="kbd-row"><span>Command palette</span><span><kbd>Ctrl/⌘</kbd> <kbd>K</kbd></span></div>' +
        '<div class="kbd-row"><span>Focus search</span><span><kbd>/</kbd></span></div>' +
        '<div class="kbd-row"><span>Previous / next lesson</span><span><kbd>←</kbd> <kbd>→</kbd></span></div>' +
        '<div class="kbd-row"><span>Toggle theme</span><span><kbd>T</kbd></span></div>' +
        '<div class="kbd-row"><span>This help</span><span><kbd>?</kbd></span></div>' +
        '<div class="kbd-row"><span>Close dialogs</span><span><kbd>Esc</kbd></span></div>' +
        '<button class="fc-back-btn kbd-close" type="button">Close</button></div>';
      document.body.appendChild(kbdOverlay);
      kbdOverlay.querySelector('.kbd-close').addEventListener('click', function () { kbdOverlay.hidden = true; });
      kbdOverlay.addEventListener('click', function (e) { if (e.target === kbdOverlay) kbdOverlay.hidden = true; });
    }
    kbdOverlay.hidden = false;
  }
  window.DSB.showKbd = showKbd;

  /* ---------------- lesson keyboard nav ---------------- */
  var lessonNav = document.querySelector('.lesson-nav');
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (overlay && !overlay.hidden) return;
    if (e.key === '?') { e.preventDefault(); showKbd(); return; }
    if (e.key === 't' || e.key === 'T') { toggleTheme(); return; }
    if (lessonNav && e.key === 'ArrowRight') {
      var n = lessonNav.querySelector('.pn.next'); if (n) location.href = n.href;
    } else if (lessonNav && e.key === 'ArrowLeft') {
      var p = lessonNav.querySelector('.pn.prev'); if (p) location.href = p.href;
    }
  });

  /* ---------------- continue-learning CTA (home) ---------------- */
  if (document.body.classList.contains('home')) {
    var cards = [].slice.call(document.querySelectorAll('.card[data-slug]'));
    var order = cards.map(function (c) { return c.getAttribute('data-slug'); });
    var titles = {};
    cards.forEach(function (c) {
      var t = c.querySelector('.card-title'); if (t) titles[c.getAttribute('data-slug')] = t.textContent.trim();
    });
    var prog = lsGet(LS_PROG, {});
    var heroCta = document.querySelector('.hero-cta');
    if (heroCta && order.length) {
      var doneCount = order.filter(function (s) { return prog[s]; }).length;
      var link = document.createElement('a');
      link.className = 'continue-cta';
      if (doneCount === 0) {
        link.innerHTML = '▶️ Start here <span class="cc-sub">Module 0 · Python from Zero</span>';
        link.href = '/lessons/' + order[0] + '.html';
      } else if (doneCount >= order.length) {
        link.innerHTML = '🎓 All 24 done — claim your certificate';
        link.href = '/certificate.html';
      } else {
        var lastSlug = null, lastTs = -1;
        order.forEach(function (s) {
          var v = prog[s]; if (!v) return;
          var ts = (typeof v === 'number') ? v : 0;
          if (ts > lastTs) { lastTs = ts; lastSlug = s; }
        });
        var nextSlug = order.find(function (s) { return !prog[s]; }) || lastSlug;
        if (lastSlug) {
          link.innerHTML = '▶️ Continue: Module <span class="cc-sub">' + (titles[lastSlug] || lastSlug) + '</span>';
          link.href = '/lessons/' + lastSlug + '.html';
        } else {
          link.innerHTML = '▶️ Next up: <span class="cc-sub">' + (titles[nextSlug] || nextSlug) + '</span>';
          link.href = '/lessons/' + nextSlug + '.html';
        }
      }
      heroCta.parentNode.insertBefore(link, heroCta.nextSibling);
    }
  }

  /* ---------------- glossary inline tooltips (lesson pages) ---------------- */
  var BLOCK = { 'action':1,'attribute':1,'class':1,'control (a)':1,'copy':1,'cell':1,'dictionary':1,'function':1,'import':1,'index':1,'layer':1,'library':1,'list':1,'merge':1,'method':1,'np':1,'object / instance':1,'power':1,'precision':1,'query':1,'recall':1,'remote':1,'return':1,'sample':1,'seed':1,'shape':1,'table':1,'target':1,'token':1,'trend':1,'variable':1,'view':1,'series':1,'shuffle':1,'self':1,'bias':1,'axis':1,'combination':1,'coefficient':1,'derivative':1,'endpoint':1,'epoch':1,'ensemble':1,'likelihood':1,'prior':1,'transformation':1,'melt':1,'join':1,'array':0,'boolean':0 };
  var ALLOW = { 'groupby':1,'posterior':1,'skew':1,'dtype':1,'reshape':1,'p-value':1,'overfitting':1,'churn':1,'centroid':1,'dendrogram':1,'clustering':1,'classification':1,'regression':1,'gini impurity':1,'inertia':1,'silhouette score':1,'explained variance ratio':1,'forward pass':1,'activation function':1,'backpropagation':1,'gradient descent':1,'learning rate':1,'vectorization':1,'broadcasting':1,'data leakage':1,'regularization':1,'validation set':1,'training set':1,'test set':1 };
  function linkable(term) {
    var t = term.trim();
    if (t.length < 3) return false;
    var low = t.toLowerCase();
    if (BLOCK[low] === 1) return false;
    if (ALLOW[low] === 1) return true;
    if (/[.()_|/\-]/.test(t)) return true;              // code-like / hyphenated / parenthesised
    if (t.length >= 10) return true;                      // long technical phrases
    if (/^[A-Z0-9 .\-]+$/.test(t) && /[A-Z]/.test(t)) return true; // acronyms (API, SQL, K-Means…)
    return false;
  }
  function initTooltips() {
    var wrap = document.querySelector('.lesson-wrap');
    if (!wrap) return;
    loadGlossary().then(function (list) {
      if (!list || !list.length) return;
      var terms = list.filter(function (e) { return linkable(e.term); })
                      .sort(function (a, b) { return b.term.length - a.term.length; });
      if (!terms.length) return;
      var byLower = {};
      terms.forEach(function (e) { byLower[e.term.toLowerCase()] = e; });
      var re = new RegExp('(^|[^A-Za-z0-9])(' + terms.map(function (e) { return escRe(e.term); }).join('|') + ')(?![A-Za-z0-9])', 'gi');
      var counts = {};
      var SKIP = 'pre,.codecell,.outputs,.toc,.runbar,script,style,.term,a,button,input,select,textarea,h1,h2,h3,.crumb,.lesson-nav,.nav-item';
      var walker = document.createTreeWalker(wrap, NodeFilter.SHOW_TEXT, {
        acceptNode: function (node) {
          var p = node.parentElement;
          if (!p || !node.textContent.trim()) return NodeFilter.FILTER_REJECT;
          if (p.closest && p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      var textNodes = [];
      var n;
      while ((n = walker.nextNode())) textNodes.push(n);
      textNodes.forEach(function (node) {
        var text = node.textContent;
        re.lastIndex = 0;
        var frags = [], m;
        while ((m = re.exec(text)) !== null) {
          var matched = m[2];
          var key = matched.toLowerCase();
          var entry = byLower[key];
          if (!entry) continue;
          if ((counts[key] || 0) >= 2) continue;         // max 2 tooltips per term per page
          counts[key] = (counts[key] || 0) + 1;
          var start = m.index + m[1].length;
          frags.push({ start: start, end: start + matched.length, entry: entry });
          if (m[0].length === 0) re.lastIndex++;         // safety
        }
        if (!frags.length) return;
        var frag = document.createDocumentFragment(), cursor = 0;
        frags.forEach(function (f) {
          if (f.start > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, f.start)));
          var span = document.createElement('span');
          span.className = 'term';
          span.textContent = text.slice(f.start, f.end);
          span.dataset.slug = f.entry.slug;
          span.dataset.def = f.entry.def;
          frag.appendChild(span);
          cursor = f.end;
        });
        if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
        node.parentNode.replaceChild(frag, node);
      });
      // tooltip behaviour
      var tip = document.createElement('div');
      tip.id = 'glossary-tooltip';
      tip.setAttribute('role', 'tooltip');
      document.body.appendChild(tip);
      var tipFor = null;
      function showTip(el) {
        tipFor = el;
        tip.innerHTML = '<div class="gt-term"></div><div class="gt-def"></div><span class="gt-more">Click for the full glossary →</span>';
        tip.querySelector('.gt-term').textContent = el.textContent;
        tip.querySelector('.gt-def').textContent = el.dataset.def || '';
        var r = el.getBoundingClientRect();
        tip.style.left = '0px'; tip.style.top = '0px';
        tip.classList.add('show');
        var tw = tip.offsetWidth, th = tip.offsetHeight;
        var left = Math.min(Math.max(8, r.left), window.innerWidth - tw - 8);
        var top = r.bottom + 8;
        if (top + th > window.innerHeight - 8) top = r.top - th - 8;
        tip.style.left = left + 'px'; tip.style.top = Math.max(8, top) + 'px';
      }
      function hideTip() { tipFor = null; tip.classList.remove('show'); }
      wrap.addEventListener('mouseover', function (e) {
        var t = e.target.closest ? e.target.closest('.term') : null;
        if (t) showTip(t);
      });
      wrap.addEventListener('mouseout', function (e) {
        var t = e.target.closest ? e.target.closest('.term') : null;
        if (t && t === tipFor) hideTip();
      });
      wrap.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('.term') : null;
        if (t) location.href = '/glossary.html#' + t.dataset.slug;
      });
      window.addEventListener('scroll', function () { if (tipFor) hideTip(); }, { passive: true });
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTooltips);
  else initTooltips();
})();
