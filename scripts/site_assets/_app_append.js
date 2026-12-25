  /* Table of Contents - auto-generated from h2/h3 */
  var tocContainer = document.getElementById("lesson-toc");
  if (tocContainer) {
    var headings = document.querySelectorAll(".lesson-body h2, .lesson-body h3");
    if (headings.length > 3) {
      var ul = document.createElement("ul");
      ul.className = "toc-list";
      headings.forEach(function (h, i) {
        if (!h.id) h.id = "section-" + i;
        var li = document.createElement("li");
        li.className = "toc-" + h.tagName.toLowerCase();
        var a = document.createElement("a");
        a.href = "#" + h.id;
        a.textContent = h.textContent;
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
          var id = entry.target.id;
          var link = tocContainer.querySelector('a[href="#' + id + '"]');
          if (link && entry.isIntersecting) {
            tocLinks.forEach(function (l) { l.classList.remove("active"); });
            link.classList.add("active");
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
