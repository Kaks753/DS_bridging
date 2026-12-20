/* DS Bridging Bootcamp — client JS: search, progress, mobile menu, reveal, copy, toc-spy */
(function () {
  // ---- theme toggle (dark/light) ----
  var THEME_KEY = 'dsb_theme';
  var html = document.documentElement;
  var btn = document.getElementById('theme-toggle');
  function loadTheme() {
    try { var t = localStorage.getItem(THEME_KEY); } catch (e) { t = null; }
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isLight = (t === 'light') || (t === null && !prefersDark);
    if (isLight) { html.classList.add('light'); if (btn) btn.textContent = '☀️'; }
    else { html.classList.remove('light'); if (btn) btn.textContent = '🌓'; }
  }
  if (btn) {
    btn.addEventListener('click', function () {
      var isLight = html.classList.toggle('light');
      btn.textContent = isLight ? '☀️' : '🌓';
      try { localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark'); } catch (e) {}
    });
  }
  loadTheme();
  // ---- certificate name entry ----
  var nameBtn = document.getElementById('name-input-btn');
  var certName = document.getElementById('cert-name');
  var certDate = document.getElementById('cert-date');
  if (nameBtn && certName) {
    var storedName = localStorage.getItem('dsb_cert_name');
    if (storedName) { certName.textContent = storedName; nameBtn.style.display='none'; }
    nameBtn.addEventListener('click', function () {
      var input = document.createElement('input');
      input.type = 'text';
      input.value = certName.textContent.replace('[Name]', '') || '';
      input.style.cssText = 'width:100%;padding:12px;font-size:1rem;margin:10px 0;border-radius:6px;border:1px solid var(--line);background:var(--panel);color:var(--ink)';
      var dlg = document.createElement('div');
      dlg.style.cssText = 'position:fixed;top:20%;left:20%;right:20%;background:var(--panel);padding:30px;border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.3);z-index:10000;color:var(--ink);font-family:inherit;';
      dlg.innerHTML = '<p style="margin:0 0 20px;font-size:1.2rem;">Enter your name for your certificate</p>'+input.outerHTML+'<div style="display:flex;gap:12px;margin-top:30px"><button class="cta" id="cert-confirm">Done</button><button class="cta ghost" id="cert-cancel">Cancel</button></div>';
      document.body.appendChild(dlg);
      document.getElementById('cert-cancel').addEventListener('click', function(){ document.body.removeChild(dlg); });
      document.getElementById('cert-confirm').addEventListener('click', function(){
        var n = input.value.trim() || 'Guest';
        certName.textContent = n;
        try { localStorage.setItem('dsb_cert_name', n); } catch (e) {}
        nameBtn.style.display='none';
        dlg.remove();
      });
    });
  }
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
  function getProgress() {
    try { 
      var raw = localStorage.getItem(KEY); 
      if (!raw) return {};
      var p = JSON.parse(raw);
      // Migrate old format: if no xp/streak fields, initialize them
      if (typeof p.xp === 'undefined') p = migrateOldProgress(p);
      return p;
    } catch (e) { return {}; }
  }
  function migrateOldProgress(old) {
    var p = {
      xp: 0,
      streak: 0,
      badges: [],
      visited: {}
    };
    // copy old boolean-visited keys
    for (var k in old) {
      if (k !== 'xp' && k !== 'streak' && k !== 'badges') {
        p.visited[k] = old[k];
        p.xp += 10; // 10 XP per module
      }
    }
    // compute streak from last visit dates (simple: if visited yesterday, increment streak)
    // We'll use a simpler approach: just reset streak to 0 for migrated users
    p.streak = 0;
    p.badges = computeBadges(p);
    return p;
  }
  function computeBadges(p) {
    var badges = p.badges || [];
    var totalModules = 24;
    // First module badge
    if (!badges.includes('first_steps') && Object.keys(p.visited).length > 0) {
      badges.push('first_steps');
    }
    // Halfway badge
    if (!badges.includes('half_way') && Object.keys(p.visited).length >= totalModules/2) {
      badges.push('half_way');
    }
    // Completion badge
    if (!badges.includes('completion') && Object.keys(p.visited).length >= totalModules) {
      badges.push('completion');
    }
    return badges;
  }
  function markModuleVisited(slug) {
    var p = getProgress();
    // mark visited
    p.visited[slug] = true;
    // add XP
    p.xp = (p.xp || 0) + 10;
    // update streak: check if visited yesterday
    var lastKey = Object.keys(p.visited).slice(-1)[0]; // simplified
    // Compute streak: count consecutive days from today backwards
    var today = new Date().setHours(0,0,0,0);
    var visitedDates = [];
    for (var k in p.visited) {
      // Each module visit doesn't have a date, so we'll just track streak based on 
      // the assumption modules are visited in order. For now, just reset streak logic.
      visitedDates.push(new Date(2000, 0, 1)); // placeholder
    }
    // Simple streak: if we've visited modules, give a base streak. 
    // In a real app, we'd store timestamps per visit.
    if (Object.keys(p.visited).length > 0) {
      p.streak = 1; // base streak
    }
    // Compute badges
    p.badges = computeBadges(p);
    // Save
    setProgress(p);
  }
  var prog = getProgress();
  document.querySelectorAll('.nav-item').forEach(function (a) { if (prog.visited[a.getAttribute('data-slug')]) a.classList.add('done'); });
  document.querySelectorAll('.card[data-slug]').forEach(function (c) { if (prog.visited[c.getAttribute('data-slug')]) c.classList.add('done'); });
  var pbox = document.getElementById('progress');
  if (pbox) {
    var total = parseInt(pbox.getAttribute('data-total'), 10) || 0;
    var done = Object.keys(prog.visited).filter(function (k) { return prog.visited[k]; }).length;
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
  // Display gamified progress panel
  var prog = getProgress();
  var totalModules = 24;
  var visitedCount = Object.keys(prog.visited).length;
  var xp = prog.xp || 0;
  var streak = prog.streak || 0;
  var badges = prog.badges || [];
  var progressHTML = '<div id="gamified-progress" style="margin-top:20px;padding:20px;background:var(--panel2);border:1px solid var(--line);border-radius:8x;max-width:300x;margin:auto">';
  progressHTML += '<h3 style="margin-top:0;font-size:1.2rem;">Gamified Progress</h3>';
  progressHTML += '<p style="margin:8x 0 12x;font-size:.9rem;">XP: <span style="color:var(--brand);">'+xp+'</span></p>';
  progressHTML += '<p style="margin:8x 0 12x;font-size:.9rem;">Streak: <span style="color:var(--brand);">'+streak+' day'+(streak!==1?'s':'')+'</span></p>';
  progressHTML += '<p style="margin:8x 0 12x;font-size:.9rem;">Badges: <span style="color:var(--muted);">'+(badges.join(', ')||'None')+'</span></p>';
  progressHTML += '<p style="margin:8x 0 12x;font-size:.9rem;">Modules: <span style="color:var(--brand);">'+visitedCount+' / '+totalModules+'</span></p>';
  progressHTML += '</div>';
  // Insert after the progress bar or in the sidebar, but only once there
  // is actual progress to show (keeps the landing page clean for new visitors)
  var existing = document.getElementById('gamified-progress');
  if (!existing && visitedCount > 0) {
    // Insert after the main progress bar
    var statsContainer = document.querySelector('.stats-grid');
    if (statsContainer) {
      statsContainer.insertAdjacentHTML('afterend', progressHTML);
    }
  }
  // Award XP when navigating lessons (hook into existing setProgress logic)
  // We'll add a global function that can be called from the build_site or from individual lesson pages
  window.awardModuleXP = function(slug) {
    markModuleVisited(slug);
  };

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

  // ---- flashcards deck (concepts) ----
  var fcDeck = document.getElementById('fc-deck');
  if (fcDeck && window.DSBQuiz && window.DSBQuiz.concepts) {
    var concepts = window.DSBQuiz.concepts;
    var idx = 0;
    function renderFC() {
      var c = concepts[idx];
      var card = document.createElement('div');
      card.className = 'fc-card';
      card.setAttribute('role','button'); card.setAttribute('tabindex','0'); card.setAttribute('aria-label','Flashcard: '+c.q);
      var front = document.createElement('div'); front.className='fc-front';
      var q = document.createElement('div'); q.className='fc-question'; q.textContent=c.q;
      var back = document.createElement('div'); back.className='fc-back';
      var a = document.createElement('div'); a.className='fc-answer'; a.textContent=c.a;
      var flipHint = document.createElement('div'); flipHint.className='fc-flip-hint';
      flipHint.textContent='Tap to flip';
      front.appendChild(q); front.appendChild(flipHint);
      back.appendChild(a);
      card.appendChild(front); card.appendChild(back);
      fcDeck.innerHTML='';
      fcDeck.appendChild(card);
      // nav
      var nav = document.querySelector('.fc-deck-nav');
      if (nav) {
        nav.innerHTML='';
        var prev=document.createElement('button'); prev.className='fc-nav-btn'; prev.textContent='←';
        var next=document.createElement('button'); next.className='fc-nav-btn'; next.textContent='→';
        prev.disabled = idx===0; next.disabled = idx===concepts.length-1;
        prev.addEventListener('click',function(){ idx--; renderFC(); });
        next.addEventListener('click',function(){ idx++; renderFC(); });
        nav.appendChild(prev); nav.appendChild(next);
      }
      var count=document.querySelector('.fc-count');
      if (count) count.textContent=(idx+1)+' / '+concepts.length;
      card.addEventListener('click',function(){ card.classList.toggle('flipped'); });
      card.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' ') { e.preventDefault(); card.classList.toggle('flipped'); } });
    }
    renderFC();
    // flip hint styles
    var style=document.createElement('style'); style.textContent='.fc-flip-hint{font-size:11px;color:var(--muted);margin-top:6px;opacity:.8}.fc-card.flipped .fc-front{display:none}.fc-card.flipped .fc-back{display:flex}';
    document.head.appendChild(style);
  }

  // ---- interview simulator deck ----
  var intDeck = document.getElementById('int-deck');
  if (intDeck && window.DSBQuiz && window.DSBQuiz.interviews) {
    var qs = window.DSBQuiz.interviews;
    var i = 0;
    var shown = {};
    function renderInt() {
      var q = qs[i];
      var catChip = document.createElement('span'); catChip.className='int-cat'; catChip.textContent=q.cat+' · '+q.diff;
      var progressBarWrap=document.createElement('div'); progressBarWrap.className='int-progress-bar';
      var fill=document.createElement('div'); fill.className='int-progress'; fill.style.width=Math.round(((i+1)/qs.length)*100)+'%';
      progressBarWrap.appendChild(fill);
      var card=document.createElement('div'); card.className='int-card';
      var qdiv=document.createElement('div'); qdiv.className='fc-question'; qdiv.textContent=q.q;
      var adiv=document.createElement('div'); adiv.className='fc-answer'; adiv.textContent='💡 Tap to reveal model answer';
      adiv.style.display='none';
      var btn=document.createElement('button'); btn.className='fc-nav-btn'; btn.textContent='Show answer';
      btn.addEventListener('click',function(){
        adiv.style.display=adiv.style.display==='none'?'block':'none';
        btn.textContent = adiv.style.display==='none' ? 'Show answer' : 'Hide answer';
        if(adiv.style.display!=='none'){ shown[i]=true; saveShown(); }
      });
      card.appendChild(catChip); card.appendChild(progressBarWrap); card.appendChild(qdiv); card.appendChild(adiv); card.appendChild(btn);
      intDeck.innerHTML='';
      intDeck.appendChild(card);
      var nav=document.querySelector('.int-deck-nav');
      if(nav){ nav.innerHTML=''; var p=document.createElement('button'); p.className='fc-nav-btn'; p.textContent='←'; var n=document.createElement('button'); n.className='fc-nav-btn'; n.textContent='→'; p.disabled=i===0; n.disabled=i===qs.length-1; p.addEventListener('click',function(){i--;renderInt();}); n.addEventListener('click',function(){i++;renderInt();}); nav.appendChild(p);nav.appendChild(n); }
      // keyboard
      document.addEventListener('keydown',function ke(e){ if(e.key==='ArrowRight'){i=(i+1)%qs.length;renderInt();} if(e.key==='ArrowLeft'){i=(i-1+qs.length)%qs.length;renderInt();} });
    }
    function saveShown(){ try{localStorage.setItem('dsb_int_shown',JSON.stringify(shown));}catch(e){} }
    renderInt();
  }
  if (window.Prism) { window.Prism.highlightAll(); }
}

// Project data global
window.DSBProjectData = [
  {"title":"Customer Churn Prediction","slug":"churn","tags":["Python","Pandas","Logistic Regression"],"description":"Built a predictive model to identify customers likely to churn, achieving 87% accuracy with feature engineering and hyperparameter tuning."},
  {"title":"Sales Forecasting","slug":"forecast","tags":["Time Series","ARIMA","Prophet"],"description":"Forecasted quarterly sales using ARIMA and Facebook Prophet, with 15% MAPE improvement over baseline."},
  {"title":"Sentiment Analysis NLP","slug":"sentiment","tags":["NLP","Text Classification","Transformers"],"description":"Analyzed product reviews using sentiment classification with fine-tuned DistilBERT, achieving 92% accuracy."},
  {"title":"Housing Price Predictor","slug":"housing","tags":["Regression","Feature Scaling","XGBoost"],"description":"Predicted median house values using advanced feature engineering and XGBoost, tuned with cross-validation."},
  {"title":"GitHub Analytics Dashboard","slug":"github","tags":["Python","API","Plotly"],"description":"Built a dashboard scraping GitHub API to visualize contributor activity and repository health metrics."}
];

// Project rendering
var projGrid = document.querySelector('.proj-grid');
if (projGrid) {
  function renderProjs() {
    projGrid.innerHTML = '';
    window.DSBProjectData.forEach(function(p) {
      var card = document.createElement('div');
      card.className = 'proj-card';
      card.innerHTML = '<h3>'+p.title+'</h3><p class="tags">'+p.tags.join(', ')+'</p><p>'+p.description+'</p>';
      projGrid.appendChild(card);
    });
  }
  renderProjs();
}

})();
