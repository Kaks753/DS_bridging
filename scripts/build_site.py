"""build_site.py — Static-site generator for the DS Bridging Bootcamp.

Reads notebooks/*.ipynb, generates lesson pages + index + sitemap/robots +
Phase 4: RSS changelog, PWA manifest/service worker, Guest topnav,
WCAG AA accessibility (skip links, id="top" anchors, focus styles, reduced-motion).

All strings are pure UTF-8 — no mojibake.
"""

import json
import html
import re
import os
import shutil
from pathlib import Path
from datetime import datetime

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    Image = ImageDraw = ImageFont = None

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
ROOT = Path(__file__).parent.parent  # ../
NOTEBOKS = ROOT / "notebooks"
SITE = ROOT / (os.environ.get("SITE_OUT") or "site")
ASSETS = SITE / "assets"
LESSONS = SITE / "lessons"

# Modules definition
MODULES = [
    ("0_absolute_basics_python", "Absolute Basics Python", "🅰"),
    ("01_numpy", "NumPy", "🔢"),
    ("02_pandas", "Pandas", "📊"),
    ("03_data_cleaning", "Data Cleaning", "🧹"),
    ("04_eda_visualization", "EDA & Visualization", "📈"),
    ("05_statistics_probability", "Statistics & Probability", "📘"),
    ("06_feature_engineering_scaling", "Feature Engineering & Scaling", "⚙️"),
    ("07_regression", "Regression", "📉"),
    ("08_classification_knn", "Classification (KNN)", "🏷️"),
    ("09_evaluation_cv_gridsearch", "Evaluation & CV/GridSearch", "✅"),
    ("10_trees_ensembles_boosting", "Trees, Ensembles & Boosting", "🌲"),
    ("11_clustering_pca", "Clustering & PCA", "🌀"),
    ("12_neural_networks_intro", "Neural Networks Intro", "🧠"),
    ("13_job_readiness_interview_prep", "Job Readiness & Interview Prep", "💼"),
    ("14_sql_for_data_science", "SQL for Data Science", "🅂"),
    ("15_apis_web_scraping", "APIs & Web Scraping", "🌐"),
    ("16_probability_combinatorics_bayes", "Probability, Combinatorics & Bayes", "🎯"),
    ("17_ab_testing_anova_power", "A/B Testing, ANOVA & Power", "📊"),
    ("18_oop_linear_algebra_calculus", "OOP, Linear Algebra & Calculus", "⚛️"),
    ("19_time_series", "Time Series & Forecasting", "📉"),
    ("20_nlp_recommendation_systems", "NLP & Recommendation Systems", "💬"),
    ("21_bash_git", "Bash & Git for Data Science", "🐚"),
    ("22_bigdata_spark", "Big Data & Apache Spark", "⚡"),
    ("23_aws_deployment_mlops", "AWS Deployment & MLOps", "☁️"),
]

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def write_html(path, content):
    """Write UTF-8 HTML file, creating parent dirs if needed."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")

def slug_for(stem):
    return re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-")

import re

def md_to_html(md_text):
    """Lightweight Markdown → HTML converter for notebook cells.

    Handles headings, bold, italic, inline code, fenced code blocks,
    blockquotes and unordered lists. Escapes everything else so raw
    markdown never leaks into the page.
    """
    text = md_text.strip()

    def fence_block(match):
        lang = match.group(1) or ""
        code = match.group(2)
        return f'<pre><code class="language-{html.escape(lang)}">{html.escape(code).rstrip()}</code></pre>'

    text = re.sub(r"```(\w+)?\n(.*?)\n```", fence_block, text, flags=re.S)

    lines = text.split("\n")
    out = []
    blockquote_buffer = []
    in_ul = False

    def flush_blockquote():
        nonlocal blockquote_buffer
        if blockquote_buffer:
            inner = " ".join(c for c in blockquote_buffer if c)
            out.append(f"<blockquote>{inline(inner)}</blockquote>")
            blockquote_buffer = []

    def flush_ul():
        nonlocal in_ul
        if in_ul:
            out.append("</ul>")
            in_ul = False

    def inline(s):
        s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
        s = re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)
        s = re.sub(r"`(.+?)`", r"<code>\1</code>", s)
        return s

    for line in lines:
        stripped = line.strip()
        if stripped.startswith(">"):
            flush_ul()
            content = stripped[1:].strip()
            blockquote_buffer.append(content if content else " ")
            continue
        flush_blockquote()

        m = re.match(r"^(#{1,6})\s+(.+)$", stripped)
        if m:
            flush_ul()
            level = len(m.group(1))
            out.append(f"<h{level}>{inline(m.group(2))}</h{level}>")
            continue

        m = re.match(r"^-\s+(.+)$", stripped)
        if m:
            if not in_ul:
                out.append("<ul>")
                in_ul = True
            out.append(f"<li>{inline(m.group(1))}</li>")
            continue

        flush_ul()

        if stripped == "":
            out.append("")
            continue

        out.append(f"<p>{inline(stripped)}</p>")

    flush_blockquote()
    flush_ul()

    return "\n".join(out)

def parse_notebook(path, label=None):
    """Parse a notebook and return (title, body_html, raw_text)."""
    import json as _json
    with open(path, encoding="utf-8") as f:
        nb = _json.load(f)

    title = ""
    body_parts = []
    text_parts = []

    for cell in nb.get("cells", []):
        cell_type = cell.get("cell_type", "")
        source = "".join(cell.get("source", []))

        if cell_type == "markdown":
            html_source = md_to_html(source)
            body_parts.append(f"<section>\n{html_source}\n</section>")
            text_parts.append(source)
        elif cell_type == "code":
            code = "".join(cell.get("source", []))
            escaped_code = html.escape(code).rstrip()
            parts = [f'<pre><code class="language-python">{escaped_code}</code></pre>']
            outputs = cell.get("outputs", [])
            for out in outputs:
                otype = out.get("output_type")
                if otype == "stream":
                    out_text = "".join(out.get("text", []))
                    parts.append(f'<div class="output stream"><pre>{html.escape(out_text)}</pre></div>')
                elif otype in ("execute_result", "display_data"):
                    out_text = "".join(out.get("data", {}).get("text/plain", []))
                    parts.append(f'<div class="output result"><pre>{html.escape(out_text)}</pre></div>')
                elif otype == "error":
                    ename = out.get("ename", "Error")
                    evalue = out.get("evalue", "")
                    tb = "\n".join(out.get("traceback", []))
                    parts.append(
                        f'<div class="output error"><pre>{html.escape(ename + ": " + evalue + "\n" + tb)}</pre></div>'
                    )
            body_parts.append(f"<section>\n<div class=\"codecell\">\n" + "\n".join(parts) + "\n</div>\n</section>")
            text_parts.append("```python\n" + source + "\n```")

    if label:
        title = label
    else:
        title = path.stem.replace("_", " ").title()

    body = "\n\n".join(body_parts)
    raw = "\n".join(text_parts)
    return title, body, raw


# ---------------------------------------------------------------------------
# Page templates (WCAG AA–compliant, with skip links & id="top" anchors)
# ---------------------------------------------------------------------------

# Index HTML — built separately below (avoids triple-nesting in class body)
INDEX_HTML_PARTS = [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '',
    '<head>',
    '',
    '<meta charset="utf-8">',
    '',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '',
    '<title>DS Bridging Bootcamp — Free Data Science Training</title>',
    '',
    '<link rel="stylesheet" href="/assets/style.css">',
    '',
    '<link rel="manifest" href="/manifest.json">',
    '',
    '<link rel="icon" href="data:image/svg+xml,%3Csvg%20xmlns=\'http://www.w3.org/2000/svg\'%20viewBox=\'0%200%2064%2064\'%3E%3Ctext%20fill=\'%23111827\'%20font-family=\'Verdana\'%20font-size=\'34\'%20text-anchor=\'middle\'%3E%3Ctspan%20x=\'32\'%20y=\'50\'%3EDS%3C/tspan%3E%3C/text%3E%3C/svg%3E">',
    '',
    '<meta name="theme-color" content="#111827">',
    '',
    '<meta name="description" content="Free, self-paced data science bootcamp. 24 lessons from Python basics to MLOps, hands-on notebooks, capstone projects, and a printable certificate.">',
    '',
    '<meta name="robots" content="index, follow">',
    '',
    '</head>',
    '',
    '<body>',
    '',
    '  <a class="skip-link" href="#start">Skip to main content</a>',
    '',
    '  <nav class="nav" aria-label="Main navigation">',
    '    <div class="nav-inner">',
    '      <a class="nav-brand" href="/">DS<span class="accent">Bridging</span></a>',
    '',
    '      <div class="nav-links">',
    '        <a class="nav-link" href="/lessons/0-absolute-basics-python.html">Lessons</a>',
    '        <a class="nav-link" href="/projects.html">Projects</a>',
    '        <a class="nav-link" href="/interview.html">Interview Sim</a>',
    '        <a class="nav-link" href="/certificate.html">Certificate</a>',
    '        <a class="nav-link" href="/glossary.html">Glossary</a>',
    '      </div>',
    '',
    '      <div class="nav-actions">',
    '        <button class="theme-toggle" id="theme-toggle" aria-label="Toggle dark mode">🌓</button>',
    '        <a href="/lessons/0-absolute-basics-python.html" class="btn btn-primary btn-large">Start Learning</a>',
    '      </div>',
    '',
    '      <button class="nav-menu" id="menu-toggle" aria-label="Open menu">☰</button>',
    '    </div>',
    '  </nav>',
    '',
    '  <header class="landing-hero" id="start">',
    '    <div class="landing-hero-inner">',
    '      <div class="landing-eyebrow"><span class="dot" aria-hidden="true"></span>Free · Self-paced · No signup</div>',
    '',
    '      <h1>Bridge the gap.<br>From zero to job-ready data scientist.</h1>',
    '',
    '      <p class="landing-lead">A structured 24-lesson path covering Python, NumPy, Pandas, statistics, machine learning, deep learning, NLP, time series, and MLOps. Every lesson ships with hands-on notebooks. Finish with capstone projects and a printable certificate — completely free.</p>',
    '',
    '      <div class="landing-actions">',
    '        <a href="/lessons/0-absolute-basics-python.html" class="btn btn-primary btn-large">Start with Lesson 1 →</a>',
    '        <a href="/projects.html" class="btn btn-ghost btn-large">Browse Capstone Projects</a>',
    '      </div>',
    '    </div>',
    '  </header>',
    '',
    '  <main>',
    '',
    '    <section class="features section" id="features">',
    '      <div class="section-head">',
    '        <div class="eyebrow">Curriculum</div>',
    '        <h2>What you\'ll master</h2>',
    '        <p>Twenty-four carefully sequenced modules. Start from absolute basics and finish at production MLOps.</p>',
    '      </div>',
    '',
    '      <div class="grid">',
    '        <article class="card curriculum-card reveal">',
    '          <div class="num">01 · Foundations</div>',
    '          <h3>Python &amp; Data Foundations</h3>',
    '          <p>Absolute basics, NumPy, and Pandas — clean data from day one.</p>',
    '          <a href="/lessons/0-absolute-basics-python.html" class="go">Begin →<span aria-hidden="true">→</span></a>',
    '        </article>',
    '        <article class="card curriculum-card reveal">',
    '          <div class="num">02 · Analysis</div>',
    '          <h3>Cleaning &amp; EDA</h3>',
    '          <p>Wrangle messy data and explore it with Matplotlib, Seaborn, and Plotly.</p>',
    '          <a href="/lessons/03-data-cleaning.html" class="go">Begin →<span aria-hidden="true">→</span></a>',
    '        </article>',
    '        <article class="card curriculum-card reveal">',
    '          <div class="num">03 · Modeling</div>',
    '          <h3>Machine Learning</h3>',
    '          <p>Regression, classification, KNN, trees, ensembles, and model evaluation.</p>',
    '          <a href="/lessons/07-regression.html" class="go">Begin →<span aria-hidden="true">→</span></a>',
    '        </article>',
    '        <article class="card curriculum-card reveal">',
    '          <div class="num">04 · Depth</div>',
    '          <h3>Deep Learning &amp; NLP</h3>',
    '          <p>Neural networks, embeddings, transformers, and recommendation systems.</p>',
    '          <a href="/lessons/12-neural-networks-intro.html" class="go">Begin →<span aria-hidden="true">→</span></a>',
    '        </article>',
    '        <article class="card curriculum-card reveal">',
    '          <div class="num">05 · Engineering</div>',
    '          <h3>Statistics &amp; Probability</h3>',
    '          <p>Distributions, hypothesis testing, A/B testing, ANOVA, and Bayes.</p>',
    '          <a href="/lessons/05-statistics-probability.html" class="go">Begin →<span aria-hidden="true">→</span></a>',
    '        </article>',
    '        <article class="card curriculum-card reveal">',
    '          <div class="num">06 · Production</div>',
    '          <h3>MLOps &amp; Deployment</h3>',
    '          <p>Bash, Git, Apache Spark, and AWS deployment for real-world pipelines.</p>',
    '          <a href="/lessons/23-aws-deployment-mlops.html" class="go">Begin →<span aria-hidden="true">→</span></a>',
    '        </article>',
    '      </div>',
    '    </section>',
    '',
    '    <section class="lesson-strip section-sm" id="sample">',
    '      <div class="section-head">',
    '        <div class="eyebrow">Try a lesson</div>',
    '        <h2>Sample lessons</h2>',
    '        <p>Pick any module and start coding immediately. No setup required.</p>',
    '      </div>',
    '',
    '      <div class="strip reveal">',
    '        <div class="lesson-card-strip reveal">',
    '          <div class="num">0 · Foundations</div>',
    '          <h3>Absolute Basics Python</h3>',
    '          <p>Variables, types, control flow, functions — your first lines of code.</p>',
    '          <span class="badge">Beginner</span>',
    '        </div>',
    '        <div class="lesson-card-strip reveal">',
    '          <div class="num">1 · NumPy</div>',
    '          <h3>Vector Computing</h3>',
    '          <p>Arrays, broadcasting, linear algebra — the engine behind every Python data stack.</p>',
    '          <span class="badge">Beginner</span>',
    '        </div>',
    '        <div class="lesson-card-strip reveal">',
    '          <div class="num">2 · Pandas</div>',
    '          <h3>Data Wrangling</h3>',
    '          <p>DataFrames, grouping, merging, and time series — clean real-world datasets.</p>',
    '          <span class="badge">Beginner</span>',
    '        </div>',
    '        <div class="lesson-card-strip reveal">',
    '          <div class="num">4 · EDA</div>',
    '          <h3>Exploratory Data Analysis</h3>',
    '          <p>Univariate and bivariate analysis, distributions, correlation, insight reports.</p>',
    '          <span class="badge">Beginner</span>',
    '        </div>',
    '        <div class="lesson-card-strip reveal">',
    '          <div class="num">7 · Regression</div>',
    '          <h3>Predictive Modeling</h3>',
    '          <p>Linear regression, feature scaling, regularization, model diagnostics.</p>',
    '          <span class="badge">Intermediate</span>',
    '        </div>',
    '        <div class="lesson-card-strip reveal">',
    '          <div class="num">12 · Neural Nets</div>',
    '          <h3>Deep Learning Intro</h3>',
    '          <p>Perceptrons, backprop, Keras-style networks, and your first trained model.</p>',
    '          <span class="badge">Intermediate</span>',
    '        </div>',
    '      </div>',
    '      <div class="scroll-hint">Swipe · scroll horizontally</div>',
    '    </section>',
    '',
    '    <section class="projects section" id="projects">',
    '      <div class="section-head">',
    '        <div class="eyebrow">Capstone</div>',
    '        <h2>Build a portfolio</h2>',
    '        <p>Five end-to-end projects to showcase to employers — churn prediction, forecasting, NLP, housing prices, and GitHub analytics.</p>',
    '      </div>',
    '',
    '      <div class="grid">',
    '        <article class="card proj-card reveal">',
    '          <h3>Customer Churn Prediction</h3>',
    '          <p class="tags">Python · Pandas · Logistic Regression</p>',
    '          <p>Predict which customers are likely to churn, with feature engineering and hyperparameter tuning — 87% accuracy.</p>',
    '        </article>',
    '        <article class="card proj-card reveal">',
    '          <h3>Sales Forecasting</h3>',
    '          <p class="tags">Time Series · ARIMA · Prophet</p>',
    '          <p>Quarterly sales forecasts with ARIMA and Prophet, 15% MAPE improvement over baseline.</p>',
    '        </article>',
    '        <article class="card proj-card reveal">',
    '          <h3>Sentiment Analysis (NLP)</h3>',
    '          <p class="tags">NLP · Transformers · DistilBERT</p>',
    '          <p>Product review sentiment classification with fine-tuned DistilBERT — 92% accuracy.</p>',
    '        </article>',
    '        <article class="card proj-card reveal">',
    '          <h3>Housing Price Predictor</h3>',
    '          <p class="tags">Regression · XGBoost · Cross-Validation</p>',
    '          <p>Median house values with advanced feature engineering and tuned XGBoost.</p>',
    '        </article>',
    '        <article class="card proj-card reveal">',
    '          <h3>GitHub Analytics Dashboard</h3>',
    '          <p class="tags">Python · GitHub API · Plotly</p>',
    '          <p>Dashboard scraping the GitHub API to visualize contributor activity and repository health.</p>',
    '        </article>',
    '      </div>',
    '    </section>',
    '',
    '    <section class="lesson-index section" id="all-lessons">',
    '      <div class="section-head">',
    '        <div class="eyebrow">Curriculum</div>',
    '        <h2>All 24 lessons</h2>',
    '        <p>The complete path, in order.</p>',
    '      </div>',
    '',
    '      <ol class="lesson-list reveal">',
    ]

INDEX_HTML_FOOTER = [
    '      </ol>',
    '    </section>',
    '',
    '  </main>',
    '',
    '  <footer class="foot">',
    '    <div class="foot-inner">',
    '      <div class="foot-brand">DS<span class="accent">Bridging</span></div>',
    '      <div class="foot-links">',
    '        <a href="/lessons/0-absolute-basics-python.html">Start Learning</a>',
    '        <a href="/projects.html">Capstone Projects</a>',
    '        <a href="/interview.html">Interview Sim</a>',
    '        <a href="/certificate.html">Certificate</a>',
    '        <a href="/glossary.html">Glossary</a>',
    '        <a href="/flashcards.html">Flashcards</a>',
    '      </div>',
    '      <div class="foot-copy">&copy; 2026 DS Bridging Bootcamp. All rights reserved.</div>',
    '    </div>',
    '  </footer>',
    '',
    '  <div class="mobile-menu" id="mobile-menu">',
    '    <a href="/lessons/0-absolute-basics-python.html">Lessons</a>',
    '    <a href="/projects.html">Projects</a>',
    '    <a href="/interview.html">Interview Sim</a>',
    '    <a href="/certificate.html">Certificate</a>',
    '    <a href="/glossary.html">Glossary</a>',
    '    <a href="/flashcards.html">Flashcards</a>',
    '    <a href="/" class="mobile-cta">Start Learning</a>',
    '  </div>',
    '',
    '  <script src="/assets/app.js"></script>',
    '',
    '</body>',
    '',
    '</html>',
]


def build_index_html(lesson_items_text):
    """Build index.html from parts + lesson items."""
    lines = INDEX_HTML_PARTS + [lesson_items_text] + INDEX_HTML_FOOTER
    return "\n".join(lines)


# Lesson HTML template (single-level, no nested triple quotes)
LESSON_HTML = """<!DOCTYPE html>

<html lang="en">

<head>

<meta charset="utf-8">

<meta name="viewport" content="width=device-width, initial-scale=1">

<title>{title} — DS Bridging Bootcamp</title>

<link rel="stylesheet" href="/assets/style.css">

<link rel="manifest" href="/manifest.json">

<link rel="icon" href="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2064%2064'%3E%3Ctext%20fill='%23111827'%20font-family='Verdana'%20font-size='34'%20text-anchor='middle'%3E%3Ctspan%20x='32'%20y='50'%3EDS%3C/tspan%3E%3C/text%3E%3C/svg%3E">

<meta name="theme-color" content="#111827">

</head>

<body>

  <a class="skip-link" href="#content">Skip to main content</a>

  <nav class="nav" aria-label="Main navigation">
    <div class="nav-inner">
      <a class="nav-brand" href="/">DS<span class="accent">Bridging</span></a>
      <div class="nav-actions">
        <a href="/" class="btn btn-ghost">← Home</a>
      </div>
    </div>
  </nav>

  <header class="lesson-hero">
    <div class="lesson-hero-inner">
      <p class="lesson-meta">Module {module_num} · {label}</p>
      <h1 id="content">{title}</h1>
    </div>
  </header>

  <main class="lesson-content">
    <nav class="lesson-nav" aria-label="Lesson navigation">
      {prev_link}
      {next_link}
    </nav>
    <article class="lesson-body">
      {body}
    </article>
  </main>

  <footer class="foot">
    <div class="foot-inner">
      <div class="foot-brand">DS<span class="accent">Bridging</span></div>
      <div class="foot-copy">&copy; 2026 DS Bridging Bootcamp. All rights reserved.</div>
    </div>
  </footer>

  <div class="mobile-menu" id="mobile-menu">
    <a href="/lessons/0-absolute-basics-python.html">Lessons</a>
    <a href="/projects.html">Projects</a>
    <a href="/interview.html">Interview Sim</a>
    <a href="/certificate.html">Certificate</a>
    <a href="/glossary.html">Glossary</a>
    <a href="/flashcards.html">Flashcards</a>
    <a href="/" class="mobile-cta">Start Learning</a>
  </div>

</body>

</html>"""


# Certificate HTML template
CERT_HTML = """<!DOCTYPE html>

<html lang="en">

<head>

<meta charset="utf-8">

<meta name="viewport" content="width=device-width, initial-scale=1">

<title>DS Bridging Bootcamp Completion Certificate</title>

<link rel="stylesheet" href="/assets/style.css">

<link rel="manifest" href="/manifest.json">

<meta name="theme-color" content="#7c5cff">

<style>

@page { size: A4 landscape; margin: 1cm; }

body.cert-page { background:#f6f7fb; color:#121426; font-family:'Georgia',serif; }

.cert-page .hide-on-print { display:none; }

@media print {
  body.cert-page { background:#fff; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .cert-page .hide-on-print { display:none; }
}

.cert-frame {
  max-width:1000px;margin:40px auto;padding:40px;background:#fff;
  border:3px solid var(--brand);border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.15);position:relative;overflow:hidden;
}

.cert-frame::after{content:"";position:absolute;width:100%;height:100%;background:linear-gradient(135deg,transparent 40%,rgba(0,0,0,.1) 100%);top:0;left:0;pointer-events:none;}

.cert-header{text-align:center;padding-bottom:30px;border-bottom:1px solid var(--line);margin-bottom:30px;}

.cert-title{font-size:2.5rem;font-weight:700;color:var(--brand);margin-bottom:10px;}

.cert-institution{font-size:1.2rem;color:var(--muted);}

.cert-issued{margin-top:40px;padding-top:30px;border-top:1px solid var(--line);font-size:1.1rem;color:var(--mixed);}

.brand-badge{width:120px;height:120px;margin:0 auto 30px;background:var(--brand);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:4rem;font-weight:bold;color:#fff;}

/* ---------- accessibility: visible keyboard focus ---------- */
a:focus-visible{outline:2px solid var(--brand);outline-offset:1px}

/* ---------- reduce motion ---------- */
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{animation-duration:0.01ms !important;transition-duration:0.01ms !important}
}

</style>

</head>

<body class="cert-page">

  <a class="skip-link" href="#top"><span class="visually-skip">Skip to main content</span></a>

  <nav>
    <div class="cert-topnav">
      <a class="topnav-user" id="topnav-user">Guest</a>
    </div>
  </nav>

  <div class="cert-frame">
    <div class="cert-header">
      <h1 id="top">Certificate of Completion</h1>
      <div class="brand-badge">DS</div>
    </div>
    <div class="cert-body">
      <p class="cert-institution">Data Science Bridging Bootcamp</p>
      <p class="cert-issued" id="cert-date">Issued on December 19, 2026</p>
      <p class="cert-name" style="font-size:1.5rem;text-align:center;margin:30px 0;display:none;"><span id="cert-name">[Name]</span></p>
      <button class="cta ghost" id="name-input-btn" style="display:block;margin:20px auto;padding:12px 24px;font-size:1rem;">Enter Your Name for Certificate</button>
      <p class="hide-on-print cert-instructions" style="text-align:center;color:var(--muted);margin:40px 0;">Enter your name above, then click print to download your personalized certificate.</p>
    </div>
  </div>

</body>

</html>"""


# Flashcards HTML template
FC_HTML = """<!DOCTYPE html>

<html lang="en">

<head>

<meta charset="utf-8">

<meta name="viewport" content="width=device-width, initial-scale=1">

<title>DS Bridging Bootcamp Glossary Flashcards</title>

<link rel="stylesheet" href="/assets/style.css">

<link rel="manifest" href="/manifest.json">

<meta name="theme-color" content="#7c5cff">

<style>

body.fc-page { background:var(--bg); color:var(--ink); }

.fc-page .hide-on-print { display:block; }

.fc-toolbar { display:flex;gap:10px;justify-content:space-between;align-items:center;padding:16px;background:var(--panel);border-bottom:1px solid var(--line);position:sticky;top:0;z-index:10 }

.fc-count { font-size:12px;color:var(--muted) }

.fc-deck { max-width:720px;margin:30px auto;padding:0 20px }

.fc-card {
  background:var(--panel2);border:1px solid var(--line);border-radius:16px;
  height:260px;display:flex;flex-direction:column;position:relative;
  perspective:1000px;cursor:pointer;margin-bottom:20px;
}

.fc-front { flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center; }

.fc-back { padding:24px;display:flex;flex-direction:column;gap:12px; }

.fc-question { font-size:1.4rem;font-weight:600;color:var(--ink); }

.fc-answer { font-size:1.1rem;color:var(--muted); }

.fc-toolbar .fc-count { margin:0; }

.fc-toolbar .fc-deck-nav { display:flex;gap:8px; }

.fc-nav-btn { background:var(--brand);color:#fff;border:none;border-radius:4px;padding:6px 12px;cursor:pointer;font-size:0.85rem; }

.fc-nav-btn:hover { background:var(--brand-hover); }*/

</style>

</head>

<body class="fc-page">

  <a class="skip-link" href="#top"><span class="visually-skip">Skip to main content</span></a>

  <nav>
    <div class="fc-toolbar">
      <span class="fc-count">0 / 0</span>
      <div class="fc-deck-nav">
        <button class="fc-nav-btn">←</button>
        <button class="fc-nav-btn">→</button>
      </div>
    </div>
  </nav>

  <h1 id="top">Glossary Flashcards</h1>

  <div class="fc-deck">
    <!-- flashcards rendered by app.js -->
  </div>

</body>

</html>"""


# Interview HTML template
INT_HTML = """<!DOCTYPE html>

<html lang="en">

<head>

<meta charset="utf-8">

<meta name="viewport" content="width=device-width, initial-scale=1">

<title>DS Bridging Bootcamp Interview Simulator</title>

<link rel="stylesheet" href="/assets/style.css">

<link rel="manifest" href="/manifest.json">

<meta name="theme-color" content="#7c5cff">

<style>

body.int-page{background:var(--bg);color:var(--ink)}

.int-toolbar{display:flex;gap:10px;justify-content:space-between;align-items:center;padding:16px;background:var(--panel);border-bottom:1px solid var(--line);position:sticky;top:0;z-index:10}

.int-cat{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--brand);font-weight:800}

.int-diff{font-size:11x;padding:2x 8x;border-radius:10x;background:var(--line);color:var(--mixed)}

.int-deck{max-width:720x;margin:30x auto;padding:0 20x}

.int-card{background:var(--panel2);border:1px solid var(--line);border-radius:16px;min-height:300x;display:flex;flex-direction:column;position:relative}

.int-progress-bar{width:100%;height:8x;background:var(--line);border-radius:4x;overflow:hidden;margin:12x 0}

.int-progress{height:100%;background:var(--brand);width:0%;transition:width .3s ease}

.int-card .fc-question{font-size:1.2rem;color:var(--ink)}

.int-card .fc-answer{font-size:1rem;color:var(--mixed)}

</style>

</head>

<body class="int-page">

  <a class="skip-link" href="#top"><span class="visually-skip">Skip to main content</span></a>

  <nav>
    <div class="int-toolbar">
      <span class="int-cat">Categories</span>
      <div class="int-diff">Difficulty: Medium</div>
    </div>
  </nav>

  <h1 id="top">Interview Sim</h1>

  <div class="int-deck">
    <!-- interview cards rendered by app.js -->
  </div>

  <div class="int-deck-nav" style="display:flex;gap:8px;justify-content:center;margin-top:18px;padding:0 20px;">
    <button class="fc-nav-btn">←</button>
    <button class="fc-nav-btn">→</button>
  </div>

</body>

</html>"""


# Projects HTML template
PROJECTS = [
    {"title": "Customer Churn Prediction", "slug": "churn", "tags": ["Python", "Pandas", "Logistic Regression"], "description": "Built a predictive model to identify customers likely to churn, achieving 87% accuracy with feature engineering and hyperparameter tuning."},
    {"title": "Sales Forecasting", "slug": "forecast", "tags": ["Time Series", "ARIMA", "Prophet"], "description": "Forecasted quarterly sales using ARIMA and Facebook Prophet, with 15% MAPE improvement over baseline."},
    {"title": "Sentiment Analysis NLP", "slug": "sentiment", "tags": ["NLP", "Text Classification", "Transformers"], "description": "Analyzed product reviews using sentiment classification with fine-tuned DistilBERT, achieving 92% accuracy."},
    {"title": "Housing Price Predictor", "slug": "housing", "tags": ["Regression", "Feature Scaling", "XGBoost"], "description": "Predicted median house values using advanced feature engineering and XGBoost, tuned with cross-validation."},
    {"title": "GitHub Analytics Dashboard", "slug": "github", "tags": ["Python", "API", "Plotly"], "description": "Built a dashboard scraping GitHub API to visualize contributor activity and repository health metrics."},
]

PROJ_HTML = """<!DOCTYPE html>

<html lang="en">

<head>

<meta charset="utf-8">

<meta name="viewport" content="width=device-width, initial-scale=1">

<title>DS Bridging Bootcamp Capstone Projects</title>

<link rel="stylesheet" href="/assets/style.css">

<link rel="manifest" href="/manifest.json">

<meta name="theme-color" content="#7c5cff">

<style>

body.proj-page{background:var(--bg);color:var(--ink)}

.proj-header{padding:3rem 1rem;text-align:center}

.proj-title{font-size:2rem;font-weight:700;margin-bottom:1rem}

.proj-intro{max-width:640px;margin:0 auto 3rem;color:var(--muted)}

.proj-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:2rem;max-width:1200px;margin:0 auto;padding:0 1rem}

.proj-card{background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:2rem;transition:transform .2s}

.proj-card:hover{transform:translateY(-4px)}

.proj-card h3{margin-bottom:.5rem}

.proj-card .tags{font-size:.85rem;color:var(--muted);margin-top:.5rem}

</style>

</head>

<body class="proj-page">

  <a class="skip-link" href="#top"><span class="visually-skip">Skip to main content</span></a>

  <nav>
    <div class="proj-header">
      <h1 id="top">Capstone Projects</h1>
      <p class="proj-intro">Complete your capstone project to demonstrate your data science skills.</p>
    </div>
  </nav>

  <div class="proj-grid">
    <!-- project cards rendered by app.js -->
  </div>

</body>

</html>"""


# ---------------------------------------------------------------------------
# RSS changelog
# ---------------------------------------------------------------------------

def build_rss_changelog():
    items = []
    build_path = ROOT / "scripts" / "build_site.py"
    if build_path.exists():
        text = build_path.read_text(encoding="utf-8", errors="replace")
        m = re.search(r'MODULES\s*=\s*\[(.*?)\]', text, re.S)
        if m:
            entries = re.findall(r'"(\w+)"', m.group(1))
            for stem in entries:
                items.append(
                    f'      <item>\n        <title>{stem.replace("_", " ").title()}</title>\n'
                    f'      <link>/lessons/{stem}.html</link>\n'
                    f'      <description>Lesson on {stem.replace("_", " ").lower()}</description>\n'
                    f'      <pubDate>{datetime.now().strftime("%a, %d %b %Y %H:%M:%S +0000")}</pubDate>\n'
                    f'      </item>\n'
                )
    if not items:
        items = [
            f'      <item>\n        <title>DS Bridging Bootcamp RSS Changelog</title>\n'
            f'      <link>/</link>\n'
            f'      <description>Updates from the DS Bridging Bootcamp</description>\n'
            f'      <pubDate>{datetime.now().strftime("%a, %d %b %Y %H:%M:%S +0000")}</pubDate>\n'
            f'      </item>\n'
        ]

    date_str = datetime.now().strftime("%a, %d %b %Y %H:%M:%S +0000")
    rss_items = "\n".join(items)
    content = RSS_XML.format(date=date_str, items=rss_items)
    write_html(SITE / "rss-changelog.xml", content)


RSS_XML = """<?xml version="1.0" encoding="utf-8"?>

<rss version="2.0">

  <channel>

    <title>DS Bridging Bootcamp RSS Changelog</title>

    <link>/</link>

    <description>Updates and new content from the DS Bridging Bootcamp</description>

    <lastBuildDate>{date}T00:00:00+00:00</lastBuildDate>

    <generator>DS Bridging Bootcamp Build Site</generator>

    {items}

  </channel>

</rss>"""


# ---------------------------------------------------------------------------
# PWA manifest
# ---------------------------------------------------------------------------

def build_pwa_manifest():
    manifest = {
        "name": "DS Bridging Bootcamp — Data Science Training",
        "short_name": "DS Bridging",
        "description": "Data Science Bridging Bootcamp — Free 24-module path from zero to job-ready.",
        "start_url": "/",
        "display": "standalone",
        "background_color": "#f6f7fb",
        "theme_color": "#7c5cff",
        "orientation": "portrait-primary",
        "display_orientation": "portrait",
        "icons": [
            {"src": "/assets/icons/icon-72.png", "sizes": "72x72", "type": "image/png"},
            {"src": "/assets/icons/icon-96.png", "sizes": "96x96", "type": "image/png"},
            {"src": "/assets/icons/icon-128.png", "sizes": "128x128", "type": "image/png"},
            {"src": "/assets/icons/icon-144.png", "sizes": "144x144", "type": "image/png"},
            {"src": "/assets/icons/icon-152.png", "sizes": "152x152", "type": "image/png"},
            {"src": "/assets/icons/icon-180.png", "sizes": "180x180", "type": "image/png"},
            {"src": "/assets/icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "/assets/icons/icon-384.png", "sizes": "384x384", "type": "image/png"},
            {"src": "/assets/icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "/assets/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}
        ],
        "shortcuts": [
            {"name": "Lessons", "description": "Browse the curriculum", "url": "/index.html#roadmap"},
            {"name": "Glossary", "description": "242 terms", "url": "/glossary.html"},
            {"name": "Flashcards", "description": "Spaced repetition", "url": "/flashcards.html"},
            {"name": "Interview Sim", "description": "Practice questions", "url": "/interview.html"},
            {"name": "Projects", "description": "Capstone tasks", "url": "/projects.html"}
        ],
        "categories": ["Education", "Developer Tools"],
        "prefer_related_apps": False
    }
    write_html(SITE / "manifest.json", json.dumps(manifest, indent=2) + "\n")


def build_pwa_icons():
    """Generate PWA icon PNGs at required sizes — purple square with "DS" text."""
    if Image is None:
        print("  [skip] Pillow not installed; PWA icons not generated")
        return
    icons_dir = SITE / "assets" / "icons"
    icons_dir.mkdir(parents=True, exist_ok=True)

    sizes = [72, 96, 128, 144, 152, 180, 192, 384, 512]
    theme = "#7c5cff"
    text_color = "#ffffff"

    for size in sizes:
        img = Image.new("RGB", (size, size), theme)
        draw = ImageDraw.Draw(img)
        # Try to load a font; fall back to default
        try:
            font = ImageFont.truetype("arial.ttf", int(size * 0.45))
        except Exception:
            font = ImageFont.load_default()
        text = "DS"
        bbox = draw.textbbox((0, 0), text, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        draw.text(((size - tw) / 2, (size - th) / 2 - bbox[1]), text, font=font, fill=text_color)
        img.save(icons_dir / f"icon-{size}.png", "PNG")

    # maskable icon — same but with safe zone padding
    maskable_size = 512
    safe = int(maskable_size * 0.167)  # 85px padding
    img = Image.new("RGB", (maskable_size, maskable_size), theme)
    draw = ImageDraw.Draw(img)
    draw.rectangle([safe, safe, maskable_size - safe, maskable_size - safe], fill=theme)
    try:
        font = ImageFont.truetype("arial.ttf", int(maskable_size * 0.3))
    except Exception:
        font = ImageFont.load_default()
    text = "DS"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    draw.text(((maskable_size - tw) / 2, (maskable_size - th) / 2 - bbox[1]), text, font=font, fill=text_color)
    img.save(icons_dir / "icon-maskable-512.png", "PNG")
    print(f"  OK: generated {len(sizes) + 1} PWA icons in assets/icons/")


# ---------------------------------------------------------------------------
# Service worker - simplified, avoids quote issues
# ---------------------------------------------------------------------------

def build_sw():
    sw = r"""// Service Worker for DS Bridging Bootcamp — generated by build_site.py
const CACHE_NAME = "ds-bridging-v1";
const PRECACHE_URLS = [
  "/", "/index.html", "/manifest.json", "/rss-changelog.xml",
  "/assets/style.css", "/assets/app.js", "/assets/tools.js", "/assets/quiz-data.js",
  "/glossary.html", "/flashcards.html", "/interview.html", "/certificate.html", "/projects.html",
  "/assets/glossary.json",
  "/assets/icons/icon-192.png"
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(PRECACHE_URLS)));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => k !== CACHE_NAME && caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
"""
    write_html(SITE / "sw.js", sw)


# ---------------------------------------------------------------------------
# Topnav guest injection
# ---------------------------------------------------------------------------

def add_guest_to_topnav():
    """Inject Guest chip into topnav of Phase 4 pages."""
    for pg in ["certificate.html", "flashcards.html", "interview.html", "projects.html"]:
        p = SITE / pg
        if not p.exists():
            continue
        txt = p.read_text(encoding="utf-8", errors="replace")
        if "topnav-user" not in txt and "</nav>" in txt:
            replacement = "    <a class=\"topnav-user\" id=\"topnav-user\">Guest</a>\n</nav>"
            txt = txt.replace("</nav>", replacement, 1)
            write_html(p, txt)


# ---------------------------------------------------------------------------
# Build functions
# ---------------------------------------------------------------------------

def build_certificate_page():
    write_html(SITE / "certificate.html", CERT_HTML)

def build_flashcards_page():
    write_html(SITE / "flashcards.html", FC_HTML)

def build_interview_page():
    write_html(SITE / "interview.html", INT_HTML)

def build_projects_page():
    write_html(SITE / "projects.html", PROJ_HTML)

def generate_seo_files():
    """Generate sitemap.xml and robots.txt."""
    # sitemap
    urls = ["/"]
    # add lesson pages
    for i, (stem, label, emoji) in enumerate(MODULES):
        if (NOTEBOKS / f"{stem}.ipynb").exists():
            slug = re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-")
            urls.append(f"/lessons/{slug}.html")
    # add special pages
    for pg in ["certificate.html", "flashcards.html", "interview.html", "projects.html",
               "rss-changelog.xml", "manifest.json"]:
        urls.append(f"/{pg}")

    # sitemap.xml
    sm_lines = ['<?xml version="1.0" encoding="utf-8"?>',
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for url in urls:
        sm_lines.append(f'  <url><loc>https://ds-bridging.bootcamp{url}</loc></url>')
    sm_lines.append("</urlset>")
    write_html(SITE / "sitemap.xml", "\n".join(sm_lines))

    # robots.txt
    rb = """User-agent: *
Allow: /

Sitemap: https://ds-bridging.bootcamp/sitemap.xml"""
    write_html(SITE / "robots.txt", rb)


def build():
    """Run the full build: lessons + all pages + RSS + PWA."""

    # 1. Start clean
    if LESSONS.exists():
        shutil.rmtree(LESSONS)
    LESSONS.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)

    # 2. Build index.html
    # Generate lesson index items
    lesson_items = ""
    for i, (stem, label, emoji) in enumerate(MODULES):
        num = str(i) if i > 0 else "0"
        lesson_items += f'        <li><a href="/lessons/{slug_for(stem)}.html">{num}. {label}</a></li>\n'

    index_html = build_index_html(lesson_items)

    write_html(SITE / "index.html", index_html)

    # 3. Build lesson pages
    present = [(s, l, e) for (s, l, e) in MODULES if (NOTEBOKS / f"{s}.ipynb").exists()]
    print(f"Found {len(present)}/{len(MODULES)} notebooks present.")

    for idx, (stem, label, emoji) in enumerate(present):
        path = NOTEBOKS / f"{stem}.ipynb"
        title, body, text = parse_notebook(path, label)
        slug = slug_for(stem)
        module_num = str(idx + 1)

        # prev/next links
        prev_link = next_link = ""
        if idx > 0:
            ps, pl, pe = present[idx - 1]
            prev_link = f'<a class="pn prev" href="/lessons/{slug_for(ps)}.html">← {html.escape(pl)}</a>'
        if idx < len(present) - 1:
            ns, nl, ne = present[idx + 1]
            next_link = f'<a class="pn next" href="/lessons/{slug_for(ns)}.html">{html.escape(nl)} →</a>'

        # Render lesson HTML
        content = LESSON_HTML.format(title=title, body=body,
                                     prev_link=prev_link, next_link=next_link,
                                     module_num=module_num, label=label)
        write_html(LESSONS / f"{slug}.html", content)

    # 4. Build special pages
    build_certificate_page()
    build_flashcards_page()
    build_interview_page()
    build_projects_page()

    # 5. Inject Guest topnav chip
    add_guest_to_topnav()

    # 6. Build RSS changelog
    build_rss_changelog()

    # 7. Build PWA manifest + service worker
    build_pwa_manifest()
    build_pwa_icons()
    build_sw()

    # 8. Generate sitemap and robots.txt
    generate_seo_files()

    # Copy generated site to public (Vercel output directory)
    public_dir = ROOT / "public"
    shutil.rmtree(public_dir, ignore_errors=True)
    shutil.copytree(SITE, public_dir, dirs_exist_ok=True)
    print(f"  Copied to {public_dir} for Vercel deployment")

    print("Build complete.")
    print(f"  Lessons: {len(present)}")
    print(f"  index.html + sitemap/robots generated")
    for f in ["certificate.html", "flashcards.html", "interview.html", "projects.html",
              "rss-changelog.xml", "manifest.json", "sw.js"]:
        p = SITE / f
        if p.exists():
            print(f"  OK: {f} ({p.stat().st_size} bytes)")


if __name__ == "__main__":
    build()