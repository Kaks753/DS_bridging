/* DS Bridging Bootcamp — client JS v2
   theme toggle, mobile menu, reveal-on-scroll, copy-code, progress tracking,
   certificate, flashcards, interview sim, projects, glossary. */
(function () {
  "use strict";

  var docEl = document.documentElement;

  /* ---------------------------------------------------------------
     Theme toggle (light default, explicit .dark class)
  --------------------------------------------------------------- */
  var THEME_KEY = 'dsb_theme';
  var themeBtns = [document.getElementById('theme-toggle'), document.getElementById('mobile-theme-toggle')].filter(Boolean);

  function applyTheme(isDark) {
    docEl.classList.toggle('dark', isDark);
    themeBtns.forEach(function (b) {
      b.textContent = isDark ? '\u2600\uFE0F' : '\uD83C\uDF13';
      b.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    });
  }
  function loadTheme() {
    var stored = null;
    try { stored = localStorage.getItem(THEME_KEY); } catch (e) {}
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark = stored ? stored === 'dark' : prefersDark;
    applyTheme(isDark);
  }
  themeBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var isDark = !docEl.classList.contains('dark');
      applyTheme(isDark);
      try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (e) {}
    });
  });
  loadTheme();

  /* ---------------------------------------------------------------
     Scroll progress bar
  --------------------------------------------------------------- */
  var rp = document.getElementById('read-progress');
  if (rp) {
    function updRP() {
      var h = document.documentElement;
      var st = h.scrollTop || document.body.scrollTop;
      var sh = h.scrollHeight - h.clientHeight;
      rp.style.width = (sh ? (st / sh * 100) : 0) + '%';
    }
    document.addEventListener('scroll', updRP, { passive: true });
    updRP();
  }

  /* ---------------------------------------------------------------
     Back to top
  --------------------------------------------------------------- */
  var btt = document.getElementById('back-to-top');
  if (!btt) {
    btt = document.createElement('button');
    btt.id = 'back-to-top';
    btt.setAttribute('aria-label', 'Back to top');
    btt.textContent = '\u2191';
    document.body.appendChild(btt);
  }
  btt.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  window.addEventListener('scroll', function () {
    if (window.scrollY > 500) btt.classList.add('show'); else btt.classList.remove('show');
  }, { passive: true });

  /* ---------------------------------------------------------------
     Reveal on scroll
  --------------------------------------------------------------- */
  var reveals = document.querySelectorAll('.reveal');
  var io = null;
  if ('IntersectionObserver' in window && reveals.length) {
    io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
      });
    }, { threshold: .12 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('visible'); });
  }
  document.querySelectorAll('.card,.why-card,.proof-item,.proj-card').forEach(function (el, i) {
    if (!el.classList.contains('reveal')) {
      el.classList.add('reveal');
      el.style.transitionDelay = (i % 4 * .06) + 's';
      if (io) io.observe(el); else el.classList.add('visible');
    }
  });

  /* ---------------------------------------------------------------
     Copy code buttons
  --------------------------------------------------------------- */
  document.querySelectorAll('.codecell').forEach(function (cell) {
    var pre = cell.querySelector('pre');
    if (!pre) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = 'Copy';
    btn.addEventListener('click', function () {
      var txt = pre.textContent;
      function ok() {
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(function () { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(ok).catch(function () {});
      } else {
        var ta = document.createElement('textarea');
        ta.value = txt;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); ok(); } catch (e) {}
        ta.remove();
      }
    });
    cell.appendChild(btn);
  });

  /* ---------------------------------------------------------------
     Mobile menu
  --------------------------------------------------------------- */
  var toggle = document.getElementById('menu-toggle');
  var mobileMenu = document.getElementById('mobile-menu');
  if (toggle && mobileMenu) {
    function openMenu() {
      mobileMenu.classList.add('open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.innerHTML = '\u2715';
    }
    function closeMenu() {
      mobileMenu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.innerHTML = '\u2630';
    }
    toggle.setAttribute('aria-label', 'Toggle navigation menu');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', function () {
      if (mobileMenu.classList.contains('open')) closeMenu(); else openMenu();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    window.addEventListener('resize', function () { if (window.innerWidth > 900) closeMenu(); });
    mobileMenu.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', closeMenu); });
    // Focus trapping: when menu is open, Tab/Shift+Tab cycles within the menu
    mobileMenu.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var focusable = mobileMenu.querySelectorAll('a, button');
      if (!focusable.length) return;
      var first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    // On open, focus the first link
    var origOpen = openMenu;
    openMenu = function () {
      origOpen();
      var first = mobileMenu.querySelector('a');
      if (first) setTimeout(function () { first.focus(); }, 50);
    };
  }

  /* ---------------------------------------------------------------
     Highlight current nav link
  --------------------------------------------------------------- */
  (function highlightNav() {
    var path = window.location.pathname.replace(/\/index\.html$/, '/');
    document.querySelectorAll('.nav-link').forEach(function (a) {
      var href = a.getAttribute('href');
      if (!href) return;
      if (href === path || (href !== '/' && path.indexOf(href) === 0)) {
        a.classList.add('is-active');
      }
    });
  })();

  /* ---------------------------------------------------------------
     Progress tracking (per-lesson visited + XP) — gamified panel
  --------------------------------------------------------------- */
  var PKEY = 'dsb_progress_v2';
  var TOTAL_MODULES = 24;
  function getProgress() {
    try {
      var raw = localStorage.getItem(PKEY);
      if (!raw) return { visited: {}, xp: 0 };
      var p = JSON.parse(raw);
      if (!p.visited) p.visited = {};
      if (typeof p.xp !== 'number') p.xp = Object.keys(p.visited).length * 10;
      return p;
    } catch (e) { return { visited: {}, xp: 0 }; }
  }
  function saveProgress(p) {
    try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch (e) {}
  }
  var currentSlug = document.body.getAttribute('data-lesson-slug');
  var progress = getProgress();
  if (currentSlug && !progress.visited[currentSlug]) {
    progress.visited[currentSlug] = true;
    progress.xp += 10;
    saveProgress(progress);
  }
  // Render progress bar in lesson hero, if present
  var barFill = document.getElementById('lesson-progress-fill');
  if (barFill) {
    var done = Object.keys(progress.visited).length;
    var pct = Math.round((done / TOTAL_MODULES) * 100);
    barFill.style.width = pct + '%';
    var barLabel = document.getElementById('lesson-progress-label');
    if (barLabel) barLabel.textContent = done + ' / ' + TOTAL_MODULES + ' modules \u00b7 ' + progress.xp + ' XP';
  }
  // Landing page mini progress panel (only if the learner has started)
  var progPanel = document.getElementById('progress-panel');
  if (progPanel) {
    var doneCount = Object.keys(progress.visited).length;
    if (doneCount > 0) {
      var pct2 = Math.round((doneCount / TOTAL_MODULES) * 100);
      progPanel.hidden = false;
      progPanel.innerHTML =
        '<h3>Your progress</h3>' +
        '<div class="lesson-progress-bar"><div class="lesson-progress-fill" style="width:' + pct2 + '%"></div></div>' +
        '<div class="progress-row"><span>Modules visited</span><b>' + doneCount + ' / ' + TOTAL_MODULES + '</b></div>' +
        '<div class="progress-row"><span>XP earned</span><b>' + progress.xp + '</b></div>';
    }
  }

  /* ---------------------------------------------------------------
     Flashcards deck (spaced repetition)
  --------------------------------------------------------------- */
  var fcDeck = document.getElementById('fc-deck');
  if (fcDeck && window.DSBQuiz && window.DSBQuiz.flashcards) {
    var allCards = window.DSBQuiz.flashcards.slice();
    var fcIdx = 0;
    var fcCountEl = document.getElementById('fc-count');
    var fcPrev = document.getElementById('fc-prev');
    var fcNext = document.getElementById('fc-next');
    var fcShuffle = document.getElementById('fc-shuffle');
    var fcFilter = document.getElementById('fc-filter');
    var correctCount = 0;

    // Populate category filter
    if (fcFilter) {
      var cats = Array.from(new Set(allCards.map(function (c) { return c.cat; }))).sort();
      fcFilter.innerHTML = '<option value="all">All categories</option>' +
        cats.map(function (c) { return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>'; }).join('');
    }

    function shuffle(arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }
    function getFiltered() {
      if (!fcFilter) return allCards;
      var cat = fcFilter.value;
      if (cat === 'all') return allCards;
      return allCards.filter(function (c) { return c.cat === cat; });
    }
    var concepts = getFiltered();
    function renderFC() {
      var c = concepts[fcIdx];
      fcDeck.innerHTML =
        '<div class="fc-card" role="button" tabindex="0" aria-label="Flashcard">' +
        '  <div class="fc-front"><div class="fc-question">' + escapeHtml(c.q) + '</div><div class="fc-flip-hint">Tap or press Enter to flip</div></div>' +
        '  <div class="fc-back"><span class="fc-answer-label">Answer (' + c.cat + ', ' + c.level + ')</span><div class="fc-answer">' + escapeHtml(c.a) + '</div>' +
        '  <div class="fc-actions"><button type="button" class="fc-btn fc-yes" aria-label="Got it">✅</button><button type="button" class="fc-btn fc-no" aria-label="Need practice">❌</button></div>' +
        '  </div>' +
        '</div>';
      var card = fcDeck.querySelector('.fc-card');
      var flipped = false;
      card.addEventListener('click', function () { flipped = !flipped; card.classList.toggle('flipped'); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipped = !flipped; card.classList.toggle('flipped'); }
      });
      var yesBtn = card.querySelector('.fc-yes');
      var noBtn = card.querySelector('.fc-no');
      if (yesBtn) yesBtn.addEventListener('click', function (e) { e.stopPropagation(); correctCount++; advance(); });
      if (noBtn) noBtn.addEventListener('click', function (e) { e.stopPropagation(); advance(); });
      if (fcCountEl) fcCountEl.textContent = (fcIdx + 1) + ' / ' + concepts.length + '  ·  ✅ ' + correctCount;
      if (fcPrev) fcPrev.disabled = fcIdx === 0;
      if (fcNext) fcNext.disabled = fcIdx === concepts.length - 1;
    }
    function advance() {
      if (fcIdx < concepts.length - 1) { fcIdx++; renderFC(); }
      else {
        fcDeck.innerHTML = '<div class="fc-done"><h3>Deck complete!</h3><p>You scored <b>' + correctCount + ' / ' + concepts.length + '</b> correct.</p><button type="button" class="btn btn-primary" id="fc-restart">Study again</button></div>';
        var restart = document.getElementById('fc-restart');
        if (restart) restart.addEventListener('click', function () { fcIdx = 0; correctCount = 0; concepts = getFiltered(); renderFC(); });
      }
    }
    if (fcPrev) fcPrev.addEventListener('click', function () { if (fcIdx > 0) { fcIdx--; renderFC(); } });
    if (fcNext) fcNext.addEventListener('click', function () { if (fcIdx < concepts.length - 1) { fcIdx++; renderFC(); } });
    if (fcShuffle) fcShuffle.addEventListener('click', function () { shuffle(allCards); concepts = getFiltered(); fcIdx = 0; correctCount = 0; renderFC(); });
    if (fcFilter) fcFilter.addEventListener('change', function () { concepts = getFiltered(); fcIdx = 0; correctCount = 0; renderFC(); });
    document.addEventListener('keydown', function (e) {
      if (!fcDeck) return;
      if (e.key === 'ArrowRight' && fcIdx < concepts.length - 1) { fcIdx++; renderFC(); }
      if (e.key === 'ArrowLeft' && fcIdx > 0) { fcIdx--; renderFC(); }
    });
    renderFC();
  }

  /* ---------------------------------------------------------------
     Interview simulator deck
  --------------------------------------------------------------- */
  var intDeck = document.getElementById('int-deck');
  if (intDeck && window.DSBQuiz && window.DSBQuiz.interviews) {
    var qs = window.DSBQuiz.interviews;
    var qi = 0;
    var intCountEl = document.getElementById('int-count');
    var intPrev = document.getElementById('int-prev');
    var intNext = document.getElementById('int-next');

    function renderInt() {
      var q = qs[qi];
      var pct = Math.round(((qi + 1) / qs.length) * 100);
      intDeck.innerHTML =
        '<div class="int-card">' +
        '  <div class="int-head"><span class="int-cat">' + escapeHtml(q.cat) + '</span><span class="int-diff">' + escapeHtml(q.diff) + '</span></div>' +
        '  <div class="int-progress-bar"><div class="int-progress" style="width:' + pct + '%"></div></div>' +
        '  <div class="fc-question">' + escapeHtml(q.q) + '</div>' +
        '  <div class="fc-answer" id="int-answer" hidden><span class="fc-answer-label">Model answer</span>' + escapeHtml(q.a) + '</div>' +
        '  <button type="button" class="btn btn-soft" id="int-reveal" style="margin-top:1.25rem;align-self:flex-start">Show model answer</button>' +
        '</div>';
      var answerBox = intDeck.querySelector('#int-answer');
      var revealBtn = intDeck.querySelector('#int-reveal');
      revealBtn.addEventListener('click', function () {
        var showing = !answerBox.hidden;
        answerBox.hidden = showing;
        revealBtn.textContent = showing ? 'Show model answer' : 'Hide model answer';
      });
      if (intCountEl) intCountEl.textContent = (qi + 1) + ' / ' + qs.length;
      if (intPrev) intPrev.disabled = qi === 0;
      if (intNext) intNext.disabled = qi === qs.length - 1;
    }
    if (intPrev) intPrev.addEventListener('click', function () { if (qi > 0) { qi--; renderInt(); } });
    if (intNext) intNext.addEventListener('click', function () { if (qi < qs.length - 1) { qi++; renderInt(); } });
    document.addEventListener('keydown', function (e) {
      if (!intDeck) return;
      if (e.key === 'ArrowRight' && qi < qs.length - 1) { qi++; renderInt(); }
      if (e.key === 'ArrowLeft' && qi > 0) { qi--; renderInt(); }
    });
    renderInt();
  }

  /* ---------------------------------------------------------------
     Certificate page
  --------------------------------------------------------------- */
  var certDisplay = document.getElementById('cert-name-display');
  if (certDisplay) {
    var nameBtn = document.getElementById('name-input-btn');
    var dateEl = document.getElementById('cert-date');
    if (dateEl) {
      var today = new Date();
      dateEl.textContent = 'Issued on ' + today.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    }
    var stored = null;
    try { stored = localStorage.getItem('dsb_cert_name'); } catch (e) {}
    if (stored) { certDisplay.textContent = stored; if (nameBtn) nameBtn.textContent = 'Change name'; }

    if (nameBtn) {
      nameBtn.addEventListener('click', function () {
        var current = certDisplay.textContent === '[Your Name]' ? '' : certDisplay.textContent;
        var name = window.prompt('Enter your full name for the certificate:', current);
        if (name === null) return;
        name = name.trim() || 'Guest Learner';
        certDisplay.textContent = name;
        nameBtn.textContent = 'Change name';
        try { localStorage.setItem('dsb_cert_name', name); } catch (e) {}
      });
    }
    var printBtn = document.getElementById('print-cert-btn');
    if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
  }

  /* ---------------------------------------------------------------
     Projects page
  --------------------------------------------------------------- */
  window.DSBProjectData = [
    { title: "Customer Churn Prediction", tags: ["Python", "Pandas", "Logistic Regression"], description: "Built a predictive model to identify customers likely to churn, achieving 87% accuracy with feature engineering and hyperparameter tuning.", module: "Modules 6\u20139" },
    { title: "Sales Forecasting", tags: ["Time Series", "ARIMA", "Prophet"], description: "Forecasted quarterly sales using ARIMA and Facebook Prophet, with 15% MAPE improvement over baseline.", module: "Module 19" },
    { title: "Sentiment Analysis (NLP)", tags: ["NLP", "Text Classification", "Transformers"], description: "Analyzed product reviews using sentiment classification with fine-tuned DistilBERT, achieving 92% accuracy.", module: "Module 20" },
    { title: "Housing Price Predictor", tags: ["Regression", "Feature Scaling", "XGBoost"], description: "Predicted median house values using advanced feature engineering and XGBoost, tuned with cross-validation.", module: "Modules 6\u20137, 10" },
    { title: "GitHub Analytics Dashboard", tags: ["Python", "API", "Plotly"], description: "Built a dashboard scraping the GitHub API to visualize contributor activity and repository health metrics.", module: "Module 15" },
    { title: "End-to-End MLOps Pipeline", tags: ["Docker", "AWS", "Monitoring"], description: "Serialized a trained model behind a serving API, containerized it, and added drift monitoring for production.", module: "Modules 22\u201323" }
  ];
  var projGrid = document.querySelector('.proj-grid');
  if (projGrid) {
    projGrid.innerHTML = window.DSBProjectData.map(function (p, i) {
      return '<article class="proj-card reveal" style="transition-delay:' + (i % 3 * .08) + 's">' +
        '<div class="proj-num">' + p.module + '</div>' +
        '<h3>' + escapeHtml(p.title) + '</h3>' +
        '<div class="tags">' + p.tags.map(function (t) { return '<span>' + escapeHtml(t) + '</span>'; }).join('') + '</div>' +
        '<p>' + escapeHtml(p.description) + '</p>' +
        '</article>';
    }).join('');
    document.querySelectorAll('.proj-card').forEach(function (el) { if (io) io.observe(el); else el.classList.add('visible'); });
  }

  /* ---------------------------------------------------------------
     Glossary page
  --------------------------------------------------------------- */
  var gloList = document.getElementById('glo-list');
  if (gloList) {
    var gloSearch = document.getElementById('glo-search');
    var gloCount = document.getElementById('glo-count');
    var gloAlphas = document.getElementById('glo-alphas');
    var allTerms = [];
    var activeLetter = null;

    function renderGlo(terms) {
      if (!terms.length) {
        gloList.innerHTML = '<div class="glo-empty">No matching terms. Try a different search.</div>';
        if (gloCount) gloCount.textContent = '0 terms';
        return;
      }
      gloList.innerHTML = terms.map(function (t) {
        return '<div class="glo-item"><div class="glo-term">' + escapeHtml(t.term) + '</div><div class="glo-def">' + escapeHtml(t.def) + '</div></div>';
      }).join('');
      if (gloCount) gloCount.textContent = terms.length + ' term' + (terms.length === 1 ? '' : 's');
    }
    function applyFilters() {
      var q = (gloSearch && gloSearch.value || '').trim().toLowerCase();
      var out = allTerms.filter(function (t) {
        if (activeLetter && t.term.charAt(0).toUpperCase() !== activeLetter) return false;
        if (!q) return true;
        return t.term.toLowerCase().indexOf(q) >= 0 || t.def.toLowerCase().indexOf(q) >= 0;
      });
      renderGlo(out);
    }
    function buildAlphas() {
      if (!gloAlphas) return;
      var letters = Array.from(new Set(allTerms.map(function (t) { return t.term.charAt(0).toUpperCase(); }))).sort();
      gloAlphas.innerHTML = '<button type="button" data-letter="" class="active">All</button>' +
        letters.map(function (l) { return '<button type="button" data-letter="' + l + '">' + l + '</button>'; }).join('');
      gloAlphas.addEventListener('click', function (e) {
        var btn = e.target.closest('button');
        if (!btn) return;
        gloAlphas.querySelectorAll('button').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        activeLetter = btn.getAttribute('data-letter') || null;
        applyFilters();
      });
    }
    fetch('/assets/glossary.json').then(function (r) { return r.json(); }).then(function (data) {
      allTerms = data.sort(function (a, b) { return a.term.localeCompare(b.term); });
      buildAlphas();
      renderGlo(allTerms);
    }).catch(function () {
      gloList.innerHTML = '<div class="glo-empty">Could not load the glossary. Please refresh.</div>';
    });
    if (gloSearch) gloSearch.addEventListener('input', applyFilters);
  }

  /* ---------------------------------------------------------------
     Helpers
  --------------------------------------------------------------- */
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  if (window.Prism) { window.Prism.highlightAll(); }

  /* ---------------------------------------------------------------
     Table of Contents (lesson pages) — auto-generated from h2/h3
  --------------------------------------------------------------- */
  var tocContainer = document.getElementById("lesson-toc");
  if (tocContainer && tocContainer.children.length === 0) {
    var headings = document.querySelectorAll(".lesson-body h2, .lesson-body h3");
    if (headings.length > 3) {
      var ul = document.createElement("ul");
      ul.className = "toc-list";
      headings.forEach(function (h, i) {
        var text = h.textContent.trim();
        var id = text.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').substring(0, 60);
        if (!h.id) h.id = id;
        var li = document.createElement("li");
        li.className = "toc-" + h.tagName.toLowerCase();
        var a = document.createElement("a");
        a.href = "#" + h.id;
        a.textContent = text;
        a.className = "toc-link";
        li.appendChild(a);
        ul.appendChild(li);
      });
      var title = document.createElement("p");
      title.className = "toc-title";
      title.textContent = "On this page";
      tocContainer.appendChild(title);
      tocContainer.appendChild(ul);

      var tocLinks = tocContainer.querySelectorAll(".toc-link");
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var id = entry.target.id;
            tocLinks.forEach(function (l) { l.classList.remove("active"); });
            var link = tocContainer.querySelector('a[href="#' + id + '"]');
            if (link) link.classList.add("active");
          }
        });
      }, { rootMargin: "-20% 0px -70% 0px", threshold: 0 });
      headings.forEach(function (h) { observer.observe(h); });

      tocLinks.forEach(function (link) {
        link.addEventListener("click", function (e) {
          e.preventDefault();
          var target = document.querySelector(link.getAttribute("href"));
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    }
  }

  /* Exercise solutions toggle */
  document.querySelectorAll(".exercise").forEach(function (ex) {
    var toggle = ex.querySelector(".solution-toggle");
    var sol = ex.querySelector(".solution");
    if (toggle && sol) {
      toggle.addEventListener("click", function () {
        var open = sol.classList.toggle("open");
        toggle.textContent = open ? "Hide solution" : "Show solution";
        sol.setAttribute("aria-hidden", String(!open));
      });
    }
  });

  /* Lesson progress tracker (localStorage) */
  var slug = document.body.getAttribute("data-lesson-slug");
  if (slug) {
    try {
      var key = "dsb_progress";
      var stored = JSON.parse(localStorage.getItem(key) || "{}");
      stored[slug] = true;
      localStorage.setItem(key, JSON.stringify(stored));
    } catch (e) {}
  }
  var progressPanel = document.getElementById("progress-panel");
  if (progressPanel) {
    try {
      var stored = JSON.parse(localStorage.getItem("dsb_progress") || "{}");
      var count = Object.keys(stored).length;
      if (count > 0) {
        progressPanel.hidden = false;
        progressPanel.innerHTML =
          "<h3>Your Progress</h3>" +
          "<div class=\"progress-row\"><span>Modules completed</span><b>" + count + " / 24</b></div>" +
          "<div class=\"progress-row\"><span>Percentage</span><b>" + Math.round(count / 24 * 100) + "%</b></div>" +
          "<div class=\"progress-bar\" style=\"margin-top:.75rem\"><div class=\"progress-fill\" style=\"width:" + (count / 24 * 100) + "%\"></div></div>";
      }
    } catch (e) {}
  }

  /* Share progress cards */
  document.querySelectorAll(".share-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var title = btn.getAttribute("data-title") || "I completed a DS Bridging module!";
      var url = window.location.href;
      if (navigator.share) {
        navigator.share({ title: title, url: url }).catch(function () {});
      } else {
        var tw = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(title) + "&url=" + encodeURIComponent(url);
        window.open(tw, "_blank", "noopener");
      }
    });
  });
  /* ---------------------------------------------------------------
     Interactive code runner (Pyodide — Python in the browser)
  --------------------------------------------------------------- */
  var runButtons = document.querySelectorAll('.run-btn');
  if (runButtons.length) {
    var pyodideReady = false;
    var pyodidePromise = null;

    function loadPyodide() {
      if (pyodidePromise) return pyodidePromise;
      pyodidePromise = new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.js';
        script.onload = function () {
          if (window.loadPyodide) {
            window.loadPyodide().then(function (pyodide) {
              window.pyodide = pyodide;
              // Pre-load common packages
              return pyodide.loadPackage(['numpy', 'pandas', 'matplotlib']).then(function () {
                resolve(true);
              });
            }).catch(function (e) { reject(e); });
          } else {
            reject(new Error('Pyodide not loaded'));
          }
        };
        script.onerror = function () { reject(new Error('Failed to load Pyodide')); };
        document.head.appendChild(script);
      });
      return pyodidePromise;
    }

    runButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var runner = btn.closest('.codecell-runner');
        if (!runner) return;
        var codeEl = runner.querySelector('pre.run-code code');
        if (!codeEl) return;
        var code = codeEl.textContent;
        var outputId = 'run-output-' + btn.getAttribute('data-hash');
        var output = document.getElementById(outputId);
        if (!output) {
          output = document.createElement('div');
          output.className = 'run-output';
          output.id = outputId;
          runner.parentNode.insertBefore(output, runner.nextSibling);
        }
        output.hidden = false;
        output.innerHTML = '<span class="run-spinner"></span> Loading Python...';

        // Preamble: import common packages that may be used
        var preamble = [
          'import numpy as np',
          'import pandas as pd'
        ].join('\n');
        var fullCode = preamble + '\n' + code;

        loadPyodide().then(function () {
          btn.textContent = 'Running...';
          btn.classList.add('loading');
          return window.pyodide.runPythonAsync(fullCode);
        }).then(function (result) {
          btn.textContent = '▶ Run in browser';
          btn.classList.remove('loading');
          if (output) {
            output.innerHTML = '<pre class="run-success">' + escapeHtml(String(result || '')) + '</pre>';
          }
        }).catch(function (err) {
          btn.textContent = '▶ Run in browser';
          btn.classList.remove('loading');
          if (output) {
            output.innerHTML = '<pre class="run-error">' + escapeHtml(String(err)) + '</pre>';
          }
        });
      });
    });
  }

})();
