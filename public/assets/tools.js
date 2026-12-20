/* DS Bridging Bootcamp — tools.js
   Page controllers for glossary / flashcards / interview / certificate / projects.
   Selected via <body data-page="…">. Depends on app.js (theme, palette) and
   quiz-data.js (interview/rapid/concept banks) where noted. */
(function () {
  'use strict';
  var page = document.body.getAttribute('data-page');
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch ( e ) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch ( e ) {} }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function shuffle(a) { a = a.slice(); for ( var i = a.length - 1; i > 0; i-- ) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ================================================================
     GLOSSARY PAGE
     ================================================================ */
  function initGlossary() {
    var listEl = $('#glo-list'), inputEl = $('#glo-search'), countEl = $('#glo-count'), alphaEl = $('#glo-alphas');
    if (!listEl) return;
    fetch('/assets/glossary.json').then(function (r) { return r.json(); }).then(function (terms) {
      var letterOf = function (t) {
        var c = t.term.charAt(0).toUpperCase();
        return (c >= 'A' && c <= 'Z') ? c : '#';
      };
      var letters = {};
      terms.forEach(function (t) { letters[letterOf(t)] = 1; });
      var sortedLetters = Object.keys(letters).sort();
      alphaEl.innerHTML = sortedLetters.map(function (L) {
        return '<button class="glo-alpha" type="button" data-l="' + L + '">' + L + '</button>';
      }).join('');
      var activeLetter = null, query = '';

      function render() {
        var q = query.trim().toLowerCase();
        var shown = terms.filter(function (t) {
          if (activeLetter && letterOf(t) !== activeLetter) return false;
          if (q && t.term.toLowerCase().indexOf(q) < 0 && (t.def || '').toLowerCase().indexOf(q) < 0) return false;
          return true;
        });
        countEl.textContent = shown.length + ' / ' + terms.length + ' terms';
        if (!shown.length) { listEl.innerHTML = '<div class="glo-empty">No terms match — try another search.</div>'; return; }
        listEl.innerHTML = shown.map(function (t) {
          return '<div class="glo-term" data-slug="' + t.slug + '" id="' + t.slug + '">' +
            '<button class="glo-link no-print" type="button" data-slug="' + t.slug + '" title="Copy link to this term">🔗 copy link</button>' +
            '<h3>' + esc(t.term) + '</h3><p>' + esc(t.def) + '</p></div>';
        }).join('');
      }
      inputEl.addEventListener('input', function () { query = inputEl.value; render(); });
      alphaEl.addEventListener('click', function (e) {
        var b = e.target.closest('.glo-alpha'); if (!b) return;
        var L = b.getAttribute('data-l');
        activeLetter = (activeLetter === L) ? null : L;
        $$('.glo-alpha', alphaEl).forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-l') === activeLetter); });
        render();
      });
      listEl.addEventListener('click', function (e) {
        var b = e.target.closest('.glo-link'); if (!b) return;
        var url = location.origin + '/glossary.html#' + b.getAttribute('data-slug');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () {
            b.textContent = '✓ copied'; setTimeout(function () { b.textContent = '🔗 copy link'; }, 1400);
          });
        }
      });
      function jumpToHash() {
        var h = location.hash.replace('#', '');
        if (!h) return;
        var node = document.getElementById(h);
        if (node && node.classList.contains('glo-term')) {
          node.scrollIntoView({ block: 'center' });
          node.classList.add('flash');
          setTimeout(function () { node.classList.remove('flash'); }, 2400);
        }
      }
      render();
      jumpToHash();
      window.addEventListener('hashchange', jumpToHash);
    }).catch(function () {
      listEl.innerHTML = '<div class="glo-empty">Could not load the glossary. Serve the site over HTTP (python -m http.server).</div>';
    });
  }

  /* ================================================================
     FLASHCARDS — SM-2-style spaced repetition
     ================================================================ */
  var SRS_KEY = 'dsb_srs';
  function srsState() { return lsGet(SRS_KEY, {}); }
  function srsSave(s) { lsSet(SRS_KEY, s); }
  function nextInterval(s, r) {           // r: 0 again · 1 hard · 2 good · 3 easy  → days
    if (r === 0) return 10 / 1440;        // 10 minutes
    var cur = s && s.interval ? s.interval : 0;
    if (r === 1) return cur ? Math.max(0.4, cur * 1.2) : 0.5;
    if (r === 2) return cur ? Math.max(1, cur * (s.ef || 2.5)) : 1;
    return cur ? Math.max(1.5, cur * (s.ef || 2.5) * 1.3) : 2;
  }
  function applyRating(s, r) {
    s = s || { ef: 2.5, interval: 0, reps: 0, due: 0 };
    var iv = nextInterval(s, r);
    if (r === 0) { s.reps = 0; s.ef = Math.max(1.3, s.ef - 0.2); }
    else {
      s.reps = (s.reps || 0) + 1;
      s.ef = Math.max(1.3, Math.min(3.0, s.ef + (r === 1 ? -0.15 : r === 3 ? 0.15 : 0)));
    }
    s.interval = iv;
    s.due = Date.now() + iv * 86400000;
    return s;
  }
  function fmtIv(days) {
    if (days < 1 / 24) return '10m';
    if (days < 1) return Math.round(days * 24) + 'h';
    if (days < 30) return (days < 10 ? Math.round(days * 10) / 10 : Math.round(days)) + 'd';
    return Math.round(days / 30) + 'mo';
  }

  function initFlashcards() {
    var root = $('#fc-root');
    if (!root || !window.DSBQuiz) return;
    var srs = srsState();
    var sessionActive = false;   // only listen for keys while a session is running
    document.addEventListener('keydown', function (h) {
      if (!sessionActive || h.target.matches('input,textarea')) return;
      var inner = $('#fc-inner');
      if (!inner) return;
      if (h.key === ' ' || h.key === 'Spacebar') { h.preventDefault(); if (!inner.classList.contains('flipped')) $('#fc-front').click(); }
      var rMap = { '1': 0, '2': 1, '3': 2, '4': 3 };
      if (inner.classList.contains('flipped') && rMap[h.key]) {
        var btn = $('.fc-rate[data-r="' + rMap[h.key] + '"]'); if (btn) btn.click();
      }
    });

    function buildDecks() {
      var decks = [];
      fetch('/assets/glossary.json').then(function (r) { return r.json(); }).then(function (g) {
        decks.push({
          id: 'glossary', emoji: '📖', title: 'Glossary',
          desc: 'All ' + g.length + ' course terms — the vocabulary of data science.',
          cards: g.map(function (t) { return { id: 'g|' + t.slug, front: t.term, back: t.def, tag: 'Term' }; })
        });
        decks.push({
          id: 'concepts', emoji: '🧮', title: 'Key Concepts & Formulas',
          desc: window.DSBQuiz.concepts.length + ' essential definitions — metrics, theorems, algorithms.',
          cards: window.DSBQuiz.concepts.map(function (c, i) { return { id: 'c|' + i, front: c.q, back: c.a, tag: 'Concept' }; })
        });
        decks.push({
          id: 'interview', emoji: '🎤', title: 'Interview Q&A',
          desc: window.DSBQuiz.interviews.length + ' classic interview questions with model answers.',
          cards: window.DSBQuiz.interviews.map(function (c, i) { return { id: 'i|' + i, front: c.q, back: c.a, tag: c.cat }; })
        });
        renderDecks(decks);
      }).catch(function () {
        root.innerHTML = '<p class="glo-empty">Could not load card data.</p>';
      });
    }

    function dueCount(cards) {
      var now = Date.now(), n = 0;
      cards.forEach(function (c) { var s = srs[c.id]; if (!s || s.due <= now) n++; });
      return n;
    }

    function renderDecks(decks) {
      root.innerHTML = '<div class="deck-grid"></div>';
      var grid = $('.deck-grid', root);
      decks.forEach(function (d) {
        var due = dueCount(d.cards);
        var learned = d.cards.filter(function (c) { var s = srs[c.id]; return s && s.interval >= 21; }).length;
        var card = el('button', 'deck-card');
        card.type = 'button';
        card.innerHTML = '<div class="dc-emoji">' + d.emoji + '</div><h3>' + esc(d.title) + '</h3>' +
          '<p>' + esc(d.desc) + '</p>' +
          '<div class="dc-meta">' + (due ? '🔔 ' + due + ' due' : '✅ all caught up') + ' · ' + d.cards.length + ' cards · ' + learned + ' mastered</div>';
        card.addEventListener('click', function () { startSession(d); });
        grid.appendChild(card);
      });
      var note = el('p', 'glo-empty no-print', 'Spaced repetition: rate each card and the app schedules it again right before you forget. Progress lives in your browser — no account needed.');
      note.style.marginTop = '6px';
      root.appendChild(note);
    }

    function startSession(deck) {
      var s = srsState();
      var now = Date.now();
      var dueCards = deck.cards.filter(function (c) { var st = s[c.id]; return !st || st.due <= now; });
      var mode = dueCards.length ? 'due' : 'all';
      var queue = mode === 'due' ? shuffle(dueCards) : shuffle(deck.cards);
      var reviewed = 0, agains = 0;

      root.innerHTML =
        '<div class="fc-stage">' +
          '<div class="fc-topbar no-print">' +
            '<button class="fc-back-btn" type="button" id="fc-decks">← Decks</button>' +
            '<div class="fc-progress"><span id="fc-prog"></span></div>' +
            '<span class="fc-counter" id="fc-count"></span>' +
          '</div>' +
          '<div class="fc-scene"><div class="fc-inner" id="fc-inner">' +
            '<div class="fc-face front" id="fc-front"><span class="fc-tag" id="fc-tag"></span><div class="fc-q" id="fc-q"></div><div class="fc-hint">Click or press <b>Space</b> to reveal</div></div>' +
            '<div class="fc-face back" id="fc-back"><span class="fc-tag" id="fc-tag2"></span><div class="fc-a" id="fc-a"></div></div>' +
          '</div></div>' +
          '<div class="fc-rating no-print" id="fc-rating" style="visibility:hidden">' +
            '<button class="fc-rate again" type="button" data-r="0">Again<small id="iv0"></small></button>' +
            '<button class="fc-rate hard" type="button" data-r="1">Hard<small id="iv1"></small></button>' +
            '<button class="fc-rate good" type="button" data-r="2">Good<small id="iv2"></small></button>' +
            '<button class="fc-rate easy" type="button" data-r="3">Easy<small id="iv3"></small></button>' +
          '</div>' +
        '</div>';

      sessionActive = true;
      var inner = $('#fc-inner'), rating = $('#fc-rating'), progEl = $('#fc-prog'), countEl = $('#fc-count');
      $('#fc-decks').addEventListener('click', function () { sessionActive = false; renderDecks(decks); });

      function showCard() {
        if (!queue.length) return finish();
        var c = queue[0];
        inner.classList.remove('flipped');
        rating.style.visibility = 'hidden';
        $('#fc-tag').textContent = c.tag || deck.title;
        $('#fc-tag2').textContent = c.tag || deck.title;
        $('#fc-q').textContent = c.front;
        $('#fc-a').textContent = c.back;
        countEl.textContent = (reviewed + 1) + ' / ' + (reviewed + queue.length);
        progEl.style.width = (reviewed / (reviewed + queue.length) * 100) + '%';
        var st = srs[c.id];
        [0, 1, 2, 3].forEach(function (r) {
          $('#iv' + r).textContent = fmtIv(nextInterval(st, r));
        });
      }
      function flip() {
        if (inner.classList.contains('flipped')) return;
        inner.classList.add('flipped');
        rating.style.visibility = 'visible';
      }
      $('#fc-front').addEventListener('click', flip);
      $('#fc-back').addEventListener('click', function () { /* keep flipped */ });
      rating.addEventListener('click', function (e) {
        var b = e.target.closest('.fc-rate'); if (!b) return;
        var r = +b.getAttribute('data-r');
        var c = queue.shift();
        srs[c.id] = applyRating(srs[c.id], r);
        if (r === 0) { agains++; queue.push(c); if (queue.length > 6) queue.splice(queue.indexOf(c), 1); } // requeue, but cap
        reviewed++;
        srsSave(srs);
        showCard();
      });
      function finish() {
        sessionActive = false;
        var mastered = deck.cards.filter(function (c) { var st = srs[c.id]; return st && st.interval >= 21; }).length;
        root.innerHTML = '<div class="fc-stage"><div class="fc-summary">' +
          '<div class="fs-big">🎉</div><h2>Session complete</h2>' +
          '<p>You reviewed <b>' + reviewed + '</b> cards (' + agains + ' needed another look).<br>' +
          mastered + ' of ' + deck.cards.length + ' cards in this deck are now mastered (interval ≥ 21 days).</p>' +
          '<div class="cert-actions no-print">' +
            '<button class="cta" type="button" id="fc-again">Study more</button>' +
            '<a class="cta ghost" href="/interview.html">Interview sim →</a>' +
          '</div></div></div>';
        $('#fc-again').addEventListener('click', function () { startSession(deck); });
      }
      showCard();
    }
    buildDecks();
  }

  /* ================================================================
     INTERVIEW SIMULATOR — mock interview (self-graded) + rapid fire
     ================================================================ */
  function initInterview() {
    var root = $('#int-root');
    if (!root || !window.DSBQuiz) return;
    var bank = window.DSBQuiz;
    var cats = {};
    bank.interviews.forEach(function (q) { cats[q.cat] = 1; });
    bank.rapid.forEach(function (q) { cats[q.cat] = 1; });
    var catList = Object.keys(cats).sort();

    function renderHome() {
      root.innerHTML =
        '<div class="int-modes">' +
          '<button class="int-mode" type="button" id="mode-mock"><div class="im-emoji">🎤</div><h3>Mock Interview</h3>' +
            '<p>Deep questions across all categories. Think out loud, reveal the model answer, then grade yourself honestly. Builds interview muscle.</p></button>' +
          '<button class="int-mode" type="button" id="mode-rapid"><div class="im-emoji">⚡</div><h3>Rapid Fire</h3>' +
            '<p>10 multiple-choice questions, instant feedback with explanations. Scored, with a breakdown by category and a retry-missed round.</p></button>' +
        '</div>' +
        '<div class="center no-print"><span class="fc-due">💡 Tip: press <b>?</b> anywhere for keyboard shortcuts</span></div>';
      $('#mode-mock').addEventListener('click', function () { startMock(); });
      $('#mode-rapid').addEventListener('click', function () { startRapid(); });
    }

    /* ---- mock interview ---- */
    function startMock() {
      root.innerHTML = '<div class="int-qcard" style="max-width:780px">' +
        '<div class="fc-topbar no-print"><button class="fc-back-btn" type="button" id="iv-back">← Back to modes</button></div>' +
        '<h3 style="margin:4px 0 2px">Pick a category</h3>' +
        '<p style="color:var(--muted);font-size:13.5px;margin:0 0 12px">Up to 12 shuffled questions. Say each answer out loud before revealing.</p>' +
        '<div class="int-modes" id="iv-cats" style="margin:0"></div></div>';
      $('#iv-back').addEventListener('click', renderHome);
      var box = $('#iv-cats');
      var all = el('button', 'int-mode'); all.type = 'button';
      all.innerHTML = '<h3>🌐 All categories</h3><p>The full shuffled mix</p>';
      all.addEventListener('click', function () { startMockWithPool(bank.interviews); });
      box.appendChild(all);
      catList.forEach(function (c) {
        var n = bank.interviews.filter(function (q) { return q.cat === c; }).length;
        if (!n) return;
        var b = el('button', 'int-mode'); b.type = 'button';
        b.innerHTML = '<h3 style="font-size:14.5px">' + esc(c) + '</h3><p>' + n + ' question' + (n > 1 ? 's' : '') + '</p>';
        b.addEventListener('click', function () {
          startMockWithPool(bank.interviews.filter(function (q) { return q.cat === c; }));
        });
        box.appendChild(b);
      });
    }

    function startMockWithPool(pool0) {
      var pool = pool0.length > 12 ? shuffle(pool0).slice(0, 12) : shuffle(pool0);
      var idx = 0, grades = [];   // 2 nailed · 1 shaky · 0 blank
      function showQ() {
        if (idx >= pool.length) return showResults();
        var q = pool[idx];
        root.innerHTML = '<div class="int-qcard"><div class="fc-topbar no-print">' +
            '<button class="fc-back-btn" type="button" id="iv-back">← Exit</button>' +
            '<span class="fc-counter">Question ' + (idx + 1) + ' / ' + pool.length + '</span></div>' +
          '<span class="int-cat">' + esc(q.cat) + '</span>' +
          '<div class="int-q">' + esc(q.q) + '</div>' +
          '<div class="int-ask">Say your answer out loud first — like you\'re in the room. Then reveal the model answer.</div>' +
          '<div id="iv-self"></div></div>';
        $('#iv-back').addEventListener('click', renderHome);
        var sc = $('#iv-self');
        var reveal = el('button', 'cta'); reveal.type = 'button'; reveal.style.marginTop = '6px';
        reveal.textContent = 'Reveal model answer';
        reveal.addEventListener('click', function () {
          reveal.remove();
          sc.appendChild(el('div', 'int-answer', '<b>Model answer:</b> ' + esc(q.a)));
          var row = el('div', 'int-selfrate no-print');
          [['😎 Nailed it', 2], ['🤔 Shaky', 1], ['😵 Blank', 0]].forEach(function (pair) {
            var b = el('button', 'fc-rate ' + (pair[1] === 2 ? 'good' : pair[1] === 1 ? 'hard' : 'again'));
            b.type = 'button'; b.textContent = pair[0];
            b.addEventListener('click', function () { grades.push({ q: q, g: pair[1] }); idx++; showQ(); });
            row.appendChild(b);
          });
          sc.appendChild(row);
        });
        sc.appendChild(reveal);
      }
      function showResults() {
        var total = grades.length;
        var score = grades.reduce(function (s, g) { return s + g.g; }, 0);
        var pct = total ? Math.round(score / (total * 2) * 100) : 0;
        var byCat = {};
        grades.forEach(function (g) {
          var c = g.q.cat;
          byCat[c] = byCat[c] || { got: 0, max: 0 };
          byCat[c].got += g.g; byCat[c].max += 2;
        });
        var weak = grades.filter(function (g) { return g.g < 2; });
        var html = '<div class="int-results"><div class="int-score">' + pct + '%</div>' +
          '<p style="color:var(--muted)">Self-graded across ' + total + ' questions' +
          (pct >= 80 ? ' — interview ready? 🔥' : pct >= 50 ? ' — solid, keep drilling.' : ' — the shaky ones below are your study plan.') + '</p>' +
          '<div style="max-width:520px;margin:18px auto;text-align:left">';
        Object.keys(byCat).sort().forEach(function (c) {
          var d = byCat[c];
          html += '<div class="int-bar-row"><span class="ibr-label">' + esc(c) + '</span>' +
            '<span class="ibr-track"><span class="ibr-fill" style="width:' + Math.round(d.got / d.max * 100) + '%"></span></span>' +
            '<span class="ibr-num">' + d.got + '/' + d.max + '</span></div>';
        });
        html += '</div>';
        if (weak.length) {
          html += '<div class="int-review"><h3>Review these (' + weak.length + ')</h3>' +
            weak.map(function (g) {
              return '<div class="int-review-item"><div class="ir-q">' + esc(g.q.q) + '</div><div class="ir-a">' + esc(g.q.a) + '</div></div>';
            }).join('') + '</div>';
        }
        html += '<div class="cert-actions no-print" style="margin-top:20px">' +
          '<button class="cta" type="button" id="iv-again">Run it again</button>' +
          '<a class="cta ghost" href="/flashcards.html">Drill with flashcards →</a></div></div>';
        root.innerHTML = html;
        $('#iv-again').addEventListener('click', renderHome);
      }
      showQ();
    }

    /* ---- rapid fire ---- */
    function startRapid(cat, onlyMissed) {
      var pool = bank.rapid.filter(function (q) { return !cat || q.cat === cat; });
      if (onlyMissed && onlyMissed.length) pool = onlyMissed;
      pool = shuffle(pool).slice(0, 10);
      var idx = 0, correct = 0, missed = [], byCat = {};
      function showQ() {
        if (idx >= pool.length) return showResults();
        var q = pool[idx];
        byCat[q.cat] = byCat[q.cat] || { got: 0, n: 0 };
        root.innerHTML = '<div class="int-qcard"><div class="fc-topbar no-print"><button class="fc-back-btn" type="button" id="rf-back">← Exit</button>' +
          '<span class="fc-counter">Q ' + (idx + 1) + ' / ' + pool.length + ' · Score ' + correct + '</span></div>' +
          '<span class="int-cat">' + esc(q.cat) + '</span>' +
          '<div class="int-q">' + esc(q.q) + '</div>' +
          '<div class="int-choices" id="rf-choices"></div><div id="rf-why"></div></div>';
        $('#rf-back').addEventListener('click', renderHome);
        var box = $('#rf-choices');
        q.choices.forEach(function (ch, i) {
          var b = el('button', 'int-choice'); b.type = 'button';
          b.innerHTML = '<b>' + String.fromCharCode(65 + i) + '.</b> ' + esc(ch);
          b.addEventListener('click', function () {
            if (box.dataset.done) return;
            box.dataset.done = '1';
            byCat[q.cat].n++;
            var btns = $$('.int-choice', box);
            btns.forEach(function (x, xi) {
              x.disabled = true;
              if (xi === q.a) x.classList.add('correct');
              else if (xi === i) x.classList.add('wrong');
            });
            if (i === q.a) { correct++; byCat[q.cat].got++; }
            else missed.push(q);
            $('#rf-why').innerHTML = '<div class="int-why">' + (i === q.a ? '✅ <b>Correct.</b> ' : '❌ <b>Not quite.</b> ') + esc(q.why) + '</div>' +
              '<div class="cert-actions no-print" style="margin-top:12px"><button class="cta" type="button" id="rf-next">' + (idx + 1 < pool.length ? 'Next question →' : 'See results →') + '</button></div>';
            $('#rf-next').addEventListener('click', function () { idx++; showQ(); });
          });
          box.appendChild(b);
        });
        document.onkeydown = function (h) {
          if (h.target.matches('input,textarea')) return;
          var n = 'abcd'.indexOf(h.key.toLowerCase());
          if (n >= 0 && n < q.choices.length && !box.dataset.done) $$('.int-choice', box)[n].click();
          if (h.key === 'Enter' && box.dataset.done) { var nx = $('#rf-next'); if (nx) nx.click(); }
        };
      }
      function showResults() {
        document.onkeydown = null;
        var pct = Math.round(correct / pool.length * 100);
        var html = '<div class="int-results"><div class="int-score">' + correct + '/' + pool.length + '</div>' +
          '<p style="color:var(--muted)">' + (pct === 100 ? 'Flawless. 🏆' : pct >= 80 ? 'Strong — interview-shaped. 🔥' : pct >= 50 ? 'Halfway there — drill the misses below.' : 'Tough round. Flashcards will fix this fast.') + '</p>' +
          '<div style="max-width:520px;margin:18px auto;text-align:left">';
        Object.keys(byCat).forEach(function (c) {
          var d = byCat[c];
          html += '<div class="int-bar-row"><span class="ibr-label">' + esc(c) + '</span>' +
            '<span class="ibr-track"><span class="ibr-fill" style="width:' + (d.n ? Math.round(d.got / d.n * 100) : 0) + '%"></span></span>' +
            '<span class="ibr-num">' + d.got + '/' + d.n + '</span></div>';
        });
        html += '</div>';
        if (missed.length) {
          html += '<div class="int-review"><h3>Missed (' + missed.length + ')</h3>' +
            missed.map(function (q) {
              return '<div class="int-review-item"><div class="ir-q">' + esc(q.q) + '</div><div class="ir-a">✅ ' + esc(q.choices[q.a]) + ' — ' + esc(q.why) + '</div></div>';
            }).join('') + '</div>';
        }
        html += '<div class="cert-actions no-print" style="margin-top:20px">' +
          (missed.length ? '<button class="cta" type="button" id="rf-retry">Retry missed (' + missed.length + ')</button>' : '') +
          '<button class="cta ghost" type="button" id="rf-new">New round</button>' +
          '<a class="cta ghost" href="/flashcards.html">Flashcards →</a></div></div>';
        root.innerHTML = html;
        var rt = $('#rf-retry'); if (rt) rt.addEventListener('click', function () { startRapid(null, missed); });
        $('#rf-new').addEventListener('click', function () { startRapid(cat); });
      }
      showQ();
    }

    renderHome();
  }

  /* ================================================================
     CERTIFICATE — canvas-rendered, unlock at 24/24 modules visited
     ================================================================ */
  function initCertificate() {
    var root = $('#cert-root');
    if (!root) return;
    var TOTAL = 24;
    var prog = lsGet('dsb_progress', {});
    var done = Object.keys(prog).filter(function (k) { return prog[k]; }).length;
    done = Math.min(done, TOTAL);

    function ring(pct) {
      var r = 52, c = 2 * Math.PI * r;
      return '<svg class="cert-ring" viewBox="0 0 120 120">' +
        '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="10"/>' +
        '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="url(#cgrad)" stroke-width="10" stroke-linecap="round" ' +
        'stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - pct / 100)) + '" transform="rotate(-90 60 60)"/>' +
        '<defs><linearGradient id="cgrad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7c5cff"/><stop offset="1" stop-color="#4dd0e1"/></linearGradient></defs>' +
        '<text x="60" y="66" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)">' + pct + '%</text></svg>';
    }

    if (done < TOTAL) {
      root.innerHTML = '<div class="cert-locked">' + ring(Math.round(done / TOTAL * 100)) +
        '<h2 style="margin:6px 0">🎓 Certificate locked</h2>' +
        '<p style="color:var(--muted);margin:0 0 16px">You\'ve visited <b>' + done + ' of ' + TOTAL + '</b> modules. ' +
        'Complete all ' + TOTAL + ' and your printable certificate unlocks automatically.</p>' +
        '<div class="cert-actions"><a class="cta" href="/index.html#roadmap">Continue the roadmap →</a>' +
        '<a class="cta ghost" href="/flashcards.html">Review with flashcards</a></div></div>';
      return;
    }

    root.innerHTML =
      '<p style="color:var(--muted)">All 24 modules visited — nice work. Type your name and mint it. 🎉</p>' +
      '<div class="cert-form no-print"><input id="cert-name" type="text" maxlength="48" placeholder="Your full name" aria-label="Your full name">' +
      '<button class="cta" type="button" id="cert-go">Generate certificate</button></div>' +
      '<div class="cert-canvas-box" id="cert-box" hidden><canvas id="cert-canvas" width="1754" height="1240" role="img" aria-label="Certificate of completion"></canvas></div>' +
      '<div class="cert-actions no-print" id="cert-actions" hidden>' +
      '<button class="cta" type="button" id="cert-dl">⬇️ Download PNG</button>' +
      '<button class="cta ghost" type="button" id="cert-print">🖨️ Print</button></div>';

    function vcode(name) {
      var h = 5381, s = name.toLowerCase() + '|' + new Date().toDateString();
      for ( var i = 0; i < s.length; i++ ) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
      var c = h.toString(36).toUpperCase();
      while (c.length < 8) c += '0';
      return 'DSB-' + c.slice(0, 4) + '-' + c.slice(4, 8);
    }

    function drawLogo(x, cx, cy, s) {
      x.save(); x.translate(cx, cy); x.scale(s, s);
      var g = x.createLinearGradient(-45, -45, 45, 45);
      g.addColorStop(0, '#7c5cff'); g.addColorStop(1, '#4dd0e1');
      x.strokeStyle = g; x.fillStyle = g; x.lineCap = 'round';
      if (x.roundRect) {
        x.beginPath(); x.roundRect(-27, -24, 8, 52, 4); x.fill();
        x.beginPath(); x.roundRect(19, -31, 8, 60, 4); x.fill();
      } else {
        x.fillRect(-27, -24, 8, 52); x.fillRect(19, -31, 8, 60);
      }
      x.lineWidth = 6; x.beginPath(); x.moveTo(-44, 10); x.lineTo(44, -2); x.stroke();
      x.lineWidth = 4; x.beginPath(); x.moveTo(-35, -23); x.bezierCurveTo(-10, 15, 10, 9, 35, -27); x.stroke();
      x.restore();
    }

    function draw(name) {
      var cv = $('#cert-canvas'), x = cv.getContext('2d');
      var W = cv.width, H = cv.height;
      x.clearRect(0, 0, W, H);
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
      var g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#7c5cff'); g.addColorStop(1, '#4dd0e1');
      x.strokeStyle = g; x.lineWidth = 16; x.strokeRect(30, 30, W - 60, H - 60);
      x.strokeStyle = '#e3e5f0'; x.lineWidth = 2; x.strokeRect(58, 58, W - 116, H - 116);
      // faint corner marks
      x.strokeStyle = 'rgba(124,92,255,.35)'; x.lineWidth = 4;
      [[58, 58, 1, 1], [W - 58, 58, -1, 1], [58, H - 58, 1, -1], [W - 58, H - 58, -1, -1]].forEach(function (p) {
        x.beginPath(); x.moveTo(p[0] + 34 * p[2], p[1]); x.lineTo(p[0], p[1]); x.lineTo(p[0], p[1] + 34 * p[3]); x.stroke();
      });
      drawLogo(x, W / 2, 190, 1.5);
      x.textAlign = 'center';
      try { x.letterSpacing = '10px'; } catch ( e ) {}
      x.fillStyle = '#191c2e';
      x.font = '700 58px Georgia, "Times New Roman", serif';
      x.fillText('CERTIFICATE OF COMPLETION', W / 2, 330);
      try { x.letterSpacing = '0px'; } catch ( e ) {}
      x.fillStyle = '#5b6178';
      x.font = '30px Georgia, serif';
      x.fillText('This certifies that', W / 2, 408);
      // name (shrink to fit)
      var fs = 88;
      x.font = 'italic 700 ' + fs + 'px Georgia, serif';
      while (x.measureText(name).width > W - 360 && fs > 44) {
        fs -= 4; x.font = 'italic 700 ' + fs + 'px Georgia, serif';
      }
      x.fillStyle = '#191c2e';
      x.fillText(name, W / 2, 512);
      var nw = Math.min(x.measureText(name).width, W - 340);
      var ng = x.createLinearGradient(W / 2 - nw / 2, 0, W / 2 + nw / 2, 0);
      ng.addColorStop(0, '#7c5cff'); ng.addColorStop(1, '#4dd0e1');
      x.strokeStyle = ng; x.lineWidth = 3;
      x.beginPath(); x.moveTo(W / 2 - nw / 2, 540); x.lineTo(W / 2 + nw / 2, 540); x.stroke();
      // body
      x.fillStyle = '#3a3f58';
      x.font = '27px Georgia, serif';
      var body = 'has successfully completed all 24 modules of the DS Bridging Bootcamp — from Python fundamentals through machine learning, SQL, statistics, deep learning, big data, and MLOps — and can explain not just how, but why.';
      var words = body.split(' '), line = '', lines = [];
      words.forEach(function (w) {
        if (x.measureText(line + w).width > W - 460) { lines.push(line); line = w + ' '; }
        else line += w + ' ';
      });
      lines.push(line);
      lines.forEach(function (ln, i) { x.fillText(ln.trim(), W / 2, 610 + i * 44); });
      // footer: date + signature
      var d = new Date();
      var dateStr = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      x.strokeStyle = '#9aa0c0'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(240, H - 210); x.lineTo(640, H - 210); x.stroke();
      x.beginPath(); x.moveTo(W - 640, H - 210); x.lineTo(W - 240, H - 210); x.stroke();
      x.fillStyle = '#191c2e'; x.font = 'italic 600 34px Georgia, serif';
      x.fillText('Stephen Muema', W - 440, H - 232);
      x.fillStyle = '#5b6178'; x.font = '22px Georgia, serif';
      x.fillText('Course Author · Mathematics + Data Science', W - 440, H - 178);
      x.fillText(dateStr, 440, H - 178);
      // verification
      x.fillStyle = '#8a90ab'; x.font = '600 20px "Segoe UI", Arial, sans-serif';
      x.fillText('Verification ' + vcode(name) + '  ·  ' + location.host + '/certificate.html', W / 2, H - 92);
      $('#cert-box').hidden = false;
      $('#cert-actions').hidden = false;
    }

    $('#cert-go').addEventListener('click', function () {
      var name = $('#cert-name').value.trim();
      if (!name) { $('#cert-name').focus(); $('#cert-name').style.borderColor = '#ef4444'; return; }
      draw(name);
    });
    $('#cert-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#cert-go').click(); });
    $('#cert-dl').addEventListener('click', function () {
      var a = document.createElement('a');
      a.download = 'ds-bridging-certificate.png';
      a.href = $('#cert-canvas').toDataURL('image/png');
      a.click();
    });
    $('#cert-print').addEventListener('click', function () { window.print(); });
  }

  /* ================================================================
     PROJECTS — persist checklist state
     ================================================================ */
  function initProjects() {
    var KEY = 'dsb_projects';
    var state = lsGet(KEY, {});
    $$('.proj-check input[type=checkbox]').forEach(function (cb) {
      var id = cb.getAttribute('data-id');
      if (state[id]) { cb.checked = true; }
      cb.addEventListener('change', function () {
        state[id] = cb.checked;
        if (!cb.checked) delete state[id];
        lsSet(KEY, state);
        updateBar(cb);
      });
      updateBar(cb);
    });
    function updateBar(cb) {
      var card = cb.closest('.proj-card');
      if (!card) return;
      var boxes = $$('input[type=checkbox]', card);
      var doneN = boxes.filter(function (b) { return b.checked; }).length;
      var pct = boxes.length ? Math.round(doneN / boxes.length * 100) : 0;
      var bar = $('.proj-bar span', card), lab = $('.proj-pct', card);
      if (bar) bar.style.width = pct + '%';
      if (lab) lab.textContent = pct + '% complete' + (pct === 100 ? ' 🎉' : '');
    }
  }

  /* ---------------- dispatch ---------------- */
  if (page === 'glossary') initGlossary();
  else if (page === 'flashcards') initFlashcards();
  else if (page === 'interview') initInterview();
  else if (page === 'certificate') initCertificate();
  else if (page === 'projects') initProjects();
})();