"""build_site.py — Static-site generator for the DS Bridging Bootcamp.

Reads notebooks/*.ipynb, generates lesson pages + index + sitemap/robots +
RSS changelog, PWA manifest/service worker, WCAG AA accessibility
(skip links, id="top" anchors, focus styles, reduced-motion).

Design system v2: every generated page shares one nav/footer component,
the bridge-logo brand identity, and the design tokens in assets/style.css.
Hand-authored pages that live only in site/ (glossary.html, 404.html) are
NOT touched by this script but follow the same system.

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
PUBLIC_DIR = ROOT / "public"
# Build into a staging dir and always copy to public/. Never build INTO public/
# (that would rmtree the source). SITE_OUT may point elsewhere, but never public/.
SITE = ROOT / (os.environ.get("SITE_OUT") or "site")
if SITE.resolve() == PUBLIC_DIR.resolve():
    SITE = ROOT / "site"
ASSETS = SITE / "assets"
LESSONS = SITE / "lessons"
# Canonical CSS/JS/icons source; build propagates these into the output dir.
SITE_ASSETS_SRC = ROOT / "scripts" / "site_assets"

BRAND_COLOR = "#7c5cff"
SITE_URL = "https://ds-bridging-bootcamp.vercel.app"
OG_IMAGE = SITE_URL + "/assets/og-cover.png"

# Bridge-logo mark as inline SVG (reused for nav brand + favicon source).
LOGO_SVG_INLINE = (
    '<svg class="logo-mark" width="28" height="28" viewBox="0 0 64 64" fill="none" '
    'aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'
    '<defs>'
    '<linearGradient id="lg" x1="0%" y1="0%" x2="100%" y2="100%">'
    '<stop offset="0%" style="stop-color:#0f172a"/><stop offset="100%" style="stop-color:#1e293b"/></linearGradient>'
    '<filter id="iconBezel" x="-20%" y="-20%" width="140%" height="140%">'
    '<feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#000000" flood-opacity="0.4"/>'
    '<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
    '<linearGradient id="bridgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">'
    '<stop offset="0%" style="stop-color:#2563eb"/><stop offset="100%" style="stop-color:#1e40af"/></linearGradient>'
    '</defs>'
    '<rect x="0" y="0" width="64" height="64" rx="16" fill="url(#lg)" filter="url(#iconBezel)"/>'
    '<text x="32" y="38" font-size="26" font-family="system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif" '
    'font-weight="700" fill="#f1f5f9" text-anchor="middle" letter-spacing="1">DS</text>'
    '<g transform="translate(24, 50)">'
    '<line x1="0" y1="0" x2="16" y2="0" stroke="url(#bridgeGrad)" stroke-width="3" stroke-linecap="round"/>'
    '<polygon points="16,-4 24,0 16,4" fill="url(#bridgeGrad)"/>'
    '</g>'
    '</svg>'
)

FAVICON_HREF = (
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E"
    "%3Crect x='9' y='12' width='3.2' height='26' rx='1.4' fill='%237c5cff'/%3E"
    "%3Crect x='35.8' y='7' width='3.2' height='31' rx='1.4' fill='%234dd0e1'/%3E"
    "%3Cpath d='M4 34 L44 27' stroke='%237c5cff' stroke-width='3.2' stroke-linecap='round'/%3E"
    "%3Cpath d='M10.6 13 C18 26, 30 22, 37.4 8.5' stroke='%234dd0e1' stroke-width='2.2' fill='none' stroke-linecap='round'/%3E"
    "%3C/svg%3E"
)

# Modules definition
# Each: (stem, label, emoji, category, difficulty, hours, prerequisites, description)
MODULES = [
    ("0_absolute_basics_python", "Absolute Basics Python", "🐣", "Foundations", "Beginner", "2–3 hrs", [], "What code/notebook/cell is, variables, types, dicts, if/for, functions, imports, reading errors"),
    ("01_numpy", "NumPy", "🔢", "Foundations", "Beginner", "2–3 hrs", ["M0"], "Vectorization, broadcasting, why loops are slow"),
    ("02_pandas", "Pandas", "🐼", "Foundations", "Beginner", "3–4 hrs", ["M0", "M1"], "Indexing, groupby, merge, reshape, renaming, datetime parsing, apply vs vectorized"),
    ("03_data_cleaning", "Data Cleaning", "🧹", "Analysis", "Beginner", "3–4 hrs", ["M2"], "Missing data (MCAR/MAR/MNAR), dtypes, duplicates, outliers"),
    ("04_eda_visualization", "EDA & Visualization", "📊", "Analysis", "Beginner", "3–4 hrs", ["M3"], "Asking questions with data, matplotlib/seaborn, storytelling"),
    ("05_statistics_probability", "Statistics & Probability", "📘", "Foundations", "Intermediate", "4–5 hrs", ["M0"], "Distributions, CLT, hypothesis tests, p-values, confidence intervals"),
    ("06_feature_engineering_scaling", "Feature Engineering & Scaling", "⚙️", "Modeling", "Intermediate", "3–4 hrs", ["M2", "M3"], "Skewness, encoding, all scalers, leakage"),
    ("07_regression", "Regression", "📉", "Modeling", "Intermediate", "4–5 hrs", ["M5", "M6"], "Linear regression from scratch + sklearn, assumptions, metrics"),
    ("08_classification_knn", "Classification (KNN)", "🏷️", "Modeling", "Intermediate", "4–5 hrs", ["M6"], "Logistic regression, KNN (metrics/weights/regression), decision boundaries, imbalance"),
    ("09_evaluation_cv_gridsearch", "Evaluation & CV/GridSearch", "✅", "Modeling", "Intermediate", "3–4 hrs", ["M7", "M8"], "Train/val/test, k-fold, GridSearch, the right metric"),
    ("10_trees_ensembles_boosting", "Trees, Ensembles & Boosting", "🌲", "Modeling", "Intermediate", "4–5 hrs", ["M8", "M9"], "Decision trees, Random Forest, XGBoost, bias–variance"),
    ("11_clustering_pca", "Clustering & PCA", "🌀", "Modeling", "Intermediate", "4–5 hrs", ["M6"], "KMeans, silhouette, hierarchical/DBSCAN/GMM, PCA math + intuition"),
    ("12_neural_networks_intro", "Neural Networks Intro", "🧠", "Deep Learning", "Intermediate", "4–5 hrs", ["M10"], "Neurons, activations, backprop intuition, a tiny net"),
    ("13_job_readiness_interview_prep", "Job Readiness & Interview Prep", "💼", "Career", "Intermediate", "3–4 hrs", ["M12"], "How to talk DS, project narratives, interview Q&A"),
    ("14_sql_for_data_science", "SQL for Data Science", "🗄️", "Foundations", "Beginner", "3–4 hrs", ["M2"], "Execution order, JOINs, subqueries, CTEs, window functions"),
    ("15_apis_web_scraping", "APIs & Web Scraping", "🌐", "Production", "Intermediate", "3–4 hrs", ["M2"], "Requests, JSON, status codes, BeautifulSoup, ethics"),
    ("16_probability_combinatorics_bayes", "Probability, Combinatorics & Bayes", "🎯", "Foundations", "Intermediate", "4–5 hrs", ["M5"], "Counting, Bayes' theorem, Naive Bayes classifier (+ by-hand examples)"),
    ("17_ab_testing_anova_power", "A/B Testing, ANOVA & Power", "🧪", "Experimentation", "Intermediate", "4–5 hrs", ["M5"], "Experiments, z/t-tests, ANOVA+Tukey, power analysis (+ by-hand t-test)"),
    ("18_oop_linear_algebra_calculus", "OOP, Linear Algebra & Calculus", "⚛️", "Foundations", "Intermediate", "4–5 hrs", ["M0"], "Classes, sklearn estimator pattern, eigen/PCA, gradient descent (+ worked examples)"),
    ("19_time_series", "Time Series & Forecasting", "📈", "Analysis", "Intermediate", "4–5 hrs", ["M5"], "Decomposition, stationarity, ARIMA/SARIMA, MAPE"),
    ("20_nlp_recommendation_systems", "NLP & Recommendation Systems", "💬", "Deep Learning", "Intermediate", "4–5 hrs", ["M6"], "TF-IDF, n-grams/bigrams, cosine similarity, sentiment, LDA topics, content/collaborative"),
    ("21_bash_git", "Bash & Git for Data Science", "🐚", "Production", "Beginner", "2–3 hrs", [], "Shell file-wrangling (grep/cut/awk/pipes), the git model, branching, .gitignore"),
    ("22_bigdata_spark", "Big Data & Apache Spark", "⚡", "Production", "Intermediate", "4–5 hrs", ["M2"], "Scale-out, partitions, lazy eval, PySpark DataFrames, Spark SQL, when not to use it"),
    ("23_aws_deployment_mlops", "AWS Deployment & MLOps", "☁️", "Production", "Intermediate", "4–5 hrs", ["M10", "M12"], "Serialize (joblib), serving API, Docker, the AWS map, drift monitoring"),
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

def _notebook_figure(out, slug, img_dir, counter):
    """Return an HTML <figure> for an image output, writing the image to disk.

    Returns ("", counter) if the output is not an image. Supports PNG, JPEG and
    SVG. counter is a one-element list used as a mutable per-lesson figure index.
    """
    data = out.get("data", {})
    if "image/svg+xml" in data:
        mime, ext, is_text = "image/svg+xml", "svg", True
    elif "image/jpeg" in data or "image/jpg" in data:
        mime, ext, is_text = "image/jpeg", "jpg", False
    elif "image/png" in data:
        mime, ext, is_text = "image/png", "png", False
    else:
        return "", counter

    b64 = data.get("image/svg+xml") or data.get("image/jpeg") or data.get("image/jpg") or data.get("image/png")
    if isinstance(b64, list):
        b64 = "".join(b64)

    img_dir.mkdir(parents=True, exist_ok=True)
    counter[0] += 1
    fname = f"{slug}-{counter[0]:02d}.{ext}"
    dest = img_dir / fname
    if is_text:
        dest.write_text(b64, encoding="utf-8")
    else:
        dest.write_bytes(__import__("base64").b64decode(b64))

    alt = f"Lesson output figure {counter[0]}"
    return (f'<figure class="notebook-figure"><img src="/assets/img/{fname}" '
            f'loading="lazy" decoding="async" alt="{html.escape(alt)}">'
            f'<figcaption>Figure {counter[0]}</figcaption></figure>'), counter


def parse_notebook(path, label=None, slug=""):
    """Parse a notebook and return (title, body_html, raw_text)."""
    import json as _json
    with open(path, encoding="utf-8") as f:
        nb = _json.load(f)

    title = ""
    body_parts = []
    text_parts = []
    img_dir = ASSETS / "img"
    counter = [0]

    def hash_code(code):
        """Deterministic short hash for output div IDs."""
        import hashlib
        return hashlib.md5(code.encode('utf-8')).hexdigest()[:8]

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
            parts = [f'<div class="codecell-runner"><div class="codecell"><button class="run-btn" type="button" aria-label="Run this code cell in the browser" data-hash="{hash_code(code)}">▶ Run in browser</button><pre class="run-code"><code class="language-python">{escaped_code}</code></pre></div></div>']
            outputs = cell.get("outputs", [])
            for out in outputs:
                otype = out.get("output_type")
                if otype == "stream":
                    out_text = "".join(out.get("text", []))
                    parts.append(f'<div class="output stream"><pre>{html.escape(out_text)}</pre></div>')
                elif otype in ("execute_result", "display_data"):
                    # Render embedded images (matplotlib etc.) as figures; otherwise text/plain.
                    fig, counter = _notebook_figure(out, slug, img_dir, counter)
                    if fig:
                        parts.append(fig)
                        continue
                    out_text = "".join(out.get("data", {}).get("text/plain", []))
                    parts.append(f'<div class="output result"><pre>{html.escape(out_text)}</pre></div>')
                elif otype == "error":
                    ename = out.get("ename", "Error")
                    evalue = out.get("evalue", "")
                    tb = "\n".join(out.get("traceback", []))
                    parts.append(
                        f'<div class="output error"><pre>{html.escape(ename + ": " + evalue + "\n" + tb)}</pre></div>'
                    )
            body_parts.append(f"<section>\n" + "\n".join(parts) + f"\n<div class=\"run-output\" id=\"run-output-{hash_code(code)}\" hidden></div>\n</section>")
            text_parts.append("```python\n" + source + "\n```")

    if label:
        title = label
    else:
        title = path.stem.replace("_", " ").title()

    body = "\n\n".join(body_parts)
    raw = "\n".join(text_parts)
    return title, body, raw


# ---------------------------------------------------------------------------
# Shared chrome: nav + footer + mobile menu (used by every generated page)
# ---------------------------------------------------------------------------

NAV_ITEMS = [
    ("/lessons/0-absolute-basics-python.html", "Lessons"),
    ("/modules.html", "Module Explorer"),
    ("/paths.html", "Learning Paths"),
    ("/projects.html", "Projects"),
    ("/interview.html", "Interview Sim"),
    ("/flashcards.html", "Flashcards"),
    ("/certificate.html", "Certificate"),
    ("/glossary.html", "Glossary"),
]

FIRST_LESSON = "/lessons/0-absolute-basics-python.html"


def render_nav(active=None):
    links = []
    for href, label in NAV_ITEMS:
        cls = "nav-link" + (" is-active" if href == active else "")
        links.append(f'        <a class="{cls}" href="{href}">{label}</a>')
    links_html = "\n".join(links)
    return f'''  <a class="skip-link" href="#content">Skip to main content</a>
  <div id="read-progress"></div>

  <nav class="nav" aria-label="Main navigation">
    <div class="nav-inner">
      <a class="nav-brand" href="/">{LOGO_SVG_INLINE}DS<span class="accent">Bridging</span></a>

      <div class="nav-links">
{links_html}
      </div>

      <div class="nav-actions">
        <button class="theme-toggle" id="theme-toggle" aria-label="Toggle dark mode">🌓</button>
        <a href="{FIRST_LESSON}" class="btn btn-primary btn-sm">Start Learning</a>
      </div>

      <button class="nav-menu" id="menu-toggle" aria-label="Open menu" aria-expanded="false">☰</button>
    </div>
  </nav>

  <div class="mobile-menu" id="mobile-menu">
    <a href="/lessons/0-absolute-basics-python.html">Lessons</a>
    <a href="/projects.html">Projects</a>
    <a href="/interview.html">Interview Sim</a>
    <a href="/flashcards.html">Flashcards</a>
    <a href="/certificate.html">Certificate</a>
    <a href="/glossary.html">Glossary</a>
    <button class="mobile-theme-toggle" id="mobile-theme-toggle" type="button" aria-label="Toggle dark mode">🌓 Theme</button>
    <a href="{FIRST_LESSON}" class="mobile-cta">Start Learning</a>
  </div>'''


FOOTER_HTML = f'''  <footer class="foot">
    <div class="foot-inner">
      <div class="foot-top">
        <div class="foot-brand">{LOGO_SVG_INLINE}DS<span class="accent">Bridging</span></div>
        <p class="foot-tag">A free, self-paced path from zero to job-ready data scientist — 24 modules, real messy data, interview-grade talking points.</p>
      </div>
      <div class="foot-links">
        <a href="{FIRST_LESSON}">Start Learning</a>
        <a href="/projects.html">Capstone Projects</a>
        <a href="/interview.html">Interview Sim</a>
        <a href="/flashcards.html">Flashcards</a>
        <a href="/certificate.html">Certificate</a>
        <a href="/glossary.html">Glossary</a>
      </div>
      <div class="foot-copy">&copy; 2026 DS Bridging Bootcamp. All rights reserved.</div>
    </div>
  </footer>

  <nav id="bottom-nav" aria-label="Mobile navigation">
    <a href="{FIRST_LESSON}">📚 Lessons</a>
    <a href="/modules.html">🗺️ Explore</a>
    <a href="/flashcards.html">🃏 Flashcards</a>
    <a href="/interview.html">💼 Interview</a>
    <a href="/certificate.html">🎓 Certificate</a>
  </nav>

  <script src="/assets/app.js?v=5"></script>'''


def head(title, description, theme_color=BRAND_COLOR, extra=""):
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="stylesheet" href="/assets/style.css?v=5">
<link rel="manifest" href="/manifest.json">
<link rel="icon" href="{FAVICON_HREF}">
<meta name="theme-color" content="{theme_color}">
<meta name="robots" content="index, follow">
<!-- Open Graph / Twitter cards for social sharing -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="DS Bridging Bootcamp">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="{OG_IMAGE}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{description}">
<meta name="twitter:image" content="{OG_IMAGE}">
<script type="application/ld+json">
{{
  "@context": "https://schema.org",
  "@type": "Course",
  "name": "{title}",
  "description": "{description}",
  "provider": {{
    "@type": "Organization",
    "name": "DS Bridging Bootcamp"
  }},
  "url": "{SITE_URL}{extra.split('canonical')[0] if 'canonical' in extra else ''}"
}}
</script>
{extra}</head>'''


# ---------------------------------------------------------------------------
# Landing page
# ---------------------------------------------------------------------------

CURRICULUM_HIGHLIGHTS = [
    ("01", "🐍", "Foundations", "Python &amp; Data Foundations",
     "Absolute basics, NumPy, and Pandas — clean data from day one.",
     "/lessons/0-absolute-basics-python.html"),
    ("02", "🧹", "Analysis", "Cleaning &amp; EDA",
     "Wrangle messy data and explore it with Matplotlib, Seaborn, and Plotly.",
     "/lessons/03-data-cleaning.html"),
    ("03", "🤖", "Modeling", "Machine Learning",
     "Regression, classification, KNN, trees, ensembles, and model evaluation.",
     "/lessons/07-regression.html"),
    ("04", "🧠", "Depth", "Deep Learning &amp; NLP",
     "Neural networks, embeddings, transformers, and recommendation systems.",
     "/lessons/12-neural-networks-intro.html"),
    ("05", "📐", "Rigor", "Statistics &amp; Probability",
     "Distributions, hypothesis testing, A/B testing, ANOVA, and Bayes.",
     "/lessons/05-statistics-probability.html"),
    ("06", "🚀", "Production", "MLOps &amp; Deployment",
     "Bash, Git, Apache Spark, and AWS deployment for real-world pipelines.",
     "/lessons/23-aws-deployment-mlops.html"),
]

SAMPLE_LESSONS = [
    ("0", "Foundations", "Absolute Basics Python", "Variables, types, control flow, functions — your first lines of code.", "Beginner", "/lessons/0-absolute-basics-python.html"),
    ("1", "NumPy", "Vector Computing", "Arrays, broadcasting, linear algebra — the engine behind every Python data stack.", "Beginner", "/lessons/01-numpy.html"),
    ("2", "Pandas", "Data Wrangling", "DataFrames, grouping, merging, and time series — clean real-world datasets.", "Beginner", "/lessons/02-pandas.html"),
    ("4", "EDA", "Exploratory Data Analysis", "Univariate and bivariate analysis, distributions, correlation, insight reports.", "Beginner", "/lessons/04-eda-visualization.html"),
    ("7", "Regression", "Predictive Modeling", "Linear regression, feature scaling, regularization, model diagnostics.", "Intermediate", "/lessons/07-regression.html"),
    ("12", "Neural Nets", "Deep Learning Intro", "Perceptrons, backprop, Keras-style networks, and your first trained model.", "Intermediate", "/lessons/12-neural-networks-intro.html"),
]

WHY_CARDS = [
    ("🌱", "Taught from first principles", "No \"just run this cell.\" Every method is built up from plain English to the math intuition before the code."),
    ("🗂️", "Realistic, messy data", "Missing values, duplicates, outliers, skew — the datasets look like production, not a tutorial."),
    ("🗣️", "Interview-grade talking points", "Every module ends with a \"say this out loud\" takeaway so you can explain *why*, not just run the code."),
    ("🛠️", "Full stack, zero gaps", "SQL, APIs, A/B testing, OOP, Spark, and AWS deployment — the parts most bootcamps skip."),
]

FAQS = [
    ("Is this actually free?", "Yes — the whole 24-module curriculum, the notebooks, the capstone projects, the interview simulator, and the certificate are free, with no signup and no paywall."),
    ("Do I need any prior coding experience?", "No. Module 0 starts from absolute zero — what a program even is — before building up to Python, NumPy, and Pandas. If you already code, skim ahead."),
    ("How long does it take to finish?", "It's fully self-paced. Going through all 24 modules at a steady pace typically takes 8–14 weeks of consistent, hands-on practice."),
    ("What do I get at the end?", "A portfolio of capstone projects (churn prediction, forecasting, NLP, housing prices, GitHub analytics, and an MLOps pipeline), a printable certificate, and interview-ready talking points for every topic."),
    ("Can I run the notebooks myself?", "Yes — every lesson is a real Jupyter notebook in the repo. Clone it, install requirements.txt, and run every cell yourself; the lesson pages mirror the notebooks exactly."),
]


def build_index_html():
    # Dynamic content counts (never hand-stale).
    glossary_n = interview_n = 0
    try:
        g = json.loads((ASSETS / "glossary.json").read_text(encoding="utf-8"))
        glossary_n = len(g)
    except Exception:
        glossary_n = 242
    try:
        qs = (ASSETS / "quiz-data.js").read_text(encoding="utf-8")
        interview_n = len(re.findall(r'\bq:\s*"', qs))
    except Exception:
        interview_n = 146

    curriculum_cards = "\n".join(
        f'''        <article class="card curriculum-card reveal">
          <div class="ico">{emoji}</div>
          <div class="num">{num} · {phase}</div>
          <h3>{title}</h3>
          <p>{desc}</p>
          <a href="{href}" class="go">Begin<span aria-hidden="true">→</span></a>
        </article>'''
        for num, emoji, phase, title, desc, href in CURRICULUM_HIGHLIGHTS
    )

    sample_cards = "\n".join(
        f'''        <div class="lesson-card-strip reveal">
          <div class="num">{num} · {phase}</div>
          <h3>{title}</h3>
          <p>{desc}</p>
          <span class="badge">{level}</span>
        </div>'''
        for num, phase, title, desc, level, href in SAMPLE_LESSONS
    )

    why_cards = "\n".join(
        f'''        <div class="card why-card reveal">
          <span class="ico" aria-hidden="true">{icon}</span>
          <h3>{title}</h3>
          <p>{desc}</p>
        </div>'''
        for icon, title, desc in WHY_CARDS
    )

    faq_items = "\n".join(
        f'''      <details>
        <summary>{q}</summary>
        <p>{a}</p>
      </details>'''
        for q, a in FAQS
    )

    lesson_items = "\n".join(
        f'        <li><a href="/lessons/{slug_for(stem)}.html">{emoji} Module {i if i > 0 else 0} — {label}</a></li>'
        for i, (stem, label, emoji, *_rest) in enumerate(MODULES)
    )

    return f'''{head(
        "DS Bridging Bootcamp — Free Data Science Training, Zero to Job-Ready",
        "Free, self-paced data science bootcamp. 24 lessons from Python basics to MLOps, hands-on notebooks, capstone projects, an interview simulator, and a printable certificate.",
    )}
<body>
{render_nav(active="/lessons/0-absolute-basics-python.html")}

  <header class="landing-hero" id="start">
    <div class="hero-grid" aria-hidden="true"></div>
    <div class="landing-hero-inner">
      <div class="landing-eyebrow"><span class="dot" aria-hidden="true"></span>Free · Self-paced · No signup</div>

      <h1 id="content">Bridge the gap. <span class="grad">From zero to job-ready</span> data scientist.</h1>

      <p class="landing-lead">A structured 24-module path covering Python, NumPy, Pandas, statistics, machine learning, deep learning, NLP, time series, and MLOps — taught from first principles on realistic, messy data. Finish with capstone projects, a mock interview simulator, and a printable certificate.</p>

      <div class="landing-actions">
        <a href="/lessons/0-absolute-basics-python.html" class="btn btn-primary btn-large">Start with Module 0 →</a>
        <a href="/projects.html" class="btn btn-ghost btn-large">Browse Capstone Projects</a>
      </div>

      <div class="landing-trust">
        <span>✅ 24 hands-on modules</span>
        <span>🗂️ Realistic messy datasets</span>
        <span>🎓 Printable certificate</span>
        <span>💬 {glossary_n}-term glossary</span>
      <div id="progress-panel" hidden></div>
      </div>
    </div>
  </header>

  <main>

    <section class="section-sm">
      <div class="container">
        <div class="proof-grid reveal">
          <div class="proof-item"><div class="big">24</div><span>Modules</span></div>
          <div class="proof-item"><div class="big">6</div><span>Capstone projects</span></div>
          <div class="proof-item"><div class="big">{interview_n}</div><span>Interview questions</span></div>
          <div class="proof-item"><div class="big">{glossary_n}</div><span>Glossary terms</span></div>
          <div class="proof-item"><div class="big">100%</div><span>Free, forever</span></div>
        </div>
      </div>
    </section>

    <section class="section alt" id="why">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Why this bootcamp</div>
          <h2>Built for quiet, deep confidence</h2>
          <p>Not a cheat-sheet dump. Every notebook teaches from first principles so you can explain <em>why</em>, not just run the code.</p>
        </div>
        <div class="why-grid">
{why_cards}
        </div>
      </div>
    </section>

    <section class="features section" id="features">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Curriculum</div>
          <h2>What you'll master</h2>
          <p>Twenty-four carefully sequenced modules. Start from absolute basics and finish at production MLOps.</p>
        </div>

        <div class="grid">
{curriculum_cards}
        </div>
      </div>
    </section>

    <section class="lesson-strip section-sm alt" id="sample">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Try a lesson</div>
          <h2>Sample lessons</h2>
          <p>Pick any module and start coding immediately. No setup required.</p>
        </div>

        <div class="strip reveal">
{sample_cards}
        </div>
        <div class="scroll-hint">Swipe to see more →</div>
      </div>
    </section>

    <section class="projects section" id="projects">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Capstone</div>
          <h2>Build a portfolio</h2>
          <p>Six end-to-end projects to showcase to employers — churn prediction, forecasting, NLP, housing prices, GitHub analytics, and a full MLOps pipeline.</p>
        </div>
        <div style="text-align:center">
          <a href="/projects.html" class="btn btn-primary btn-large">View all capstone projects →</a>
        </div>
      </div>
    </section>

    <section class="lesson-index section alt" id="all-lessons">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Curriculum</div>
          <h2>All 24 modules</h2>
          <p>The complete path, in order.</p>
        </div>

        <ol class="lesson-list reveal" style="list-style:none">
{lesson_items}
        </ol>
      </div>
    </section>

    <section class="faq section" id="faq">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">FAQ</div>
          <h2>Questions, answered</h2>
        </div>
        <div class="faq-list reveal">
{faq_items}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="cta-band reveal">
        <h2>Ready to bridge the gap?</h2>
        <p>Start with Module 0 — absolute zero, no assumptions — and work your way to a full portfolio.</p>
        <a href="/lessons/0-absolute-basics-python.html" class="btn btn-primary btn-large">Start Learning Free →</a>
      </div>
    </section>

  </main>

{FOOTER_HTML}

</body>
</html>'''


# ---------------------------------------------------------------------------
# Lesson page template
# ---------------------------------------------------------------------------

def build_lesson_html(title, body, prev_link, next_link, module_num, label, slug, total, colab_url=""):
    nav_block = render_nav(active="/lessons/0-absolute-basics-python.html")
    nav_links = ""
    if prev_link or next_link:
        nav_links = f'''    <nav class="lesson-nav" aria-label="Lesson navigation">
      {prev_link}
      {next_link}
    </nav>'''
    run_badges = ""
    if colab_url:
        run_badges = f'''      <div class="run-badges">
        <a class="run-badge colab" href="{colab_url}" target="_blank" rel="noopener noreferrer" aria-label="Open this notebook in Google Colab">
          <img src="https://colab.research.google.com/assets/colab-badge.svg" alt="Open in Colab" loading="lazy">
        </a>
        <a class="run-badge github" href="https://github.com/Kaks753/DS_bridging/blob/main/notebooks/{slug}.ipynb" target="_blank" rel="noopener noreferrer" aria-label="View this notebook on GitHub">
          View on GitHub
        </a>
      </div>'''
    return f'''{head(f"{title} — DS Bridging Bootcamp", f"Module {module_num}: {title}. Part of the free DS Bridging data science bootcamp.")}
<body data-lesson-slug="{slug}">
{nav_block}

  <header class="lesson-hero">
    <div class="lesson-hero-inner">
      <p class="lesson-meta">Module {module_num} of {total} · {label}</p>
      <h1>{title}</h1>
      <div class="lesson-progress-bar"><div class="lesson-progress-fill" id="lesson-progress-fill"></div></div>
      <p id="lesson-progress-label" style="color:var(--muted);font-size:.85rem;margin-top:.5rem"></p>
{run_badges}
      <button class="share-btn" type="button" data-title="I just completed {title} on DS Bridging Bootcamp! 🚀" aria-label="Share this lesson">📤 Share</button>
    </div>
  </header>

  <main class="lesson-content" id="content">
{nav_links}
    <div class="lesson-wrapper">
      <aside id="lesson-toc"></aside>
      <article class="lesson-body">
        {body}
      </article>
    </div>
{nav_links}
  </main>

{FOOTER_HTML}

</body>
</html>'''


# ---------------------------------------------------------------------------
# Certificate page
# ---------------------------------------------------------------------------

def build_certificate_html():
    return f'''{head("Certificate of Completion — DS Bridging Bootcamp", "Generate your free, printable DS Bridging Bootcamp certificate of completion.")}
<body>
{render_nav(active="/certificate.html")}

  <header class="tool-hero">
    <h1 id="content">🎓 Certificate of Completion</h1>
    <p>Enter your name, then print or save as PDF. Free, no signup required.</p>
  </header>

  <div class="cert-wrap">
    <div class="cert-frame">
      <div class="cert-header">
        <div class="cert-badge">DS</div>
        <h2 class="cert-title">Certificate of Completion</h2>
        <p class="cert-institution">DS Bridging Bootcamp</p>
      </div>
      <div class="cert-body">
        <p>This certifies that</p>
        <div class="cert-name-display" id="cert-name-display">[Your Name]</div>
        <p>has successfully completed the 24-module Data Science Bridging Bootcamp curriculum, covering Python, statistics, machine learning, deep learning, NLP, and MLOps.</p>
        <div class="name-input-wrapper hide-on-print">
          <button class="btn btn-ghost btn-block" id="name-input-btn" type="button">Enter your name</button>
        </div>
        <p class="cert-issued" id="cert-date">Issued on December 20, 2026</p>
        <div class="cert-actions hide-on-print">
          <button class="btn btn-primary btn-large" id="print-cert-btn" type="button">🖨️ Print / Save as PDF</button>
          <a href="/lessons/0-absolute-basics-python.html" class="btn btn-ghost btn-large">Back to Lessons</a>
        </div>
      </div>
    </div>
  </div>

{FOOTER_HTML}

</body>
</html>'''


# ---------------------------------------------------------------------------
# Flashcards page
# ---------------------------------------------------------------------------

def build_flashcards_html():
    return f'''{head("Glossary Flashcards — DS Bridging Bootcamp", "Flip through spaced-repetition flashcards covering every key data science concept — free, no signup.")}
<body>
{render_nav(active="/flashcards.html")}

  <header class="tool-hero">
    <h1 id="content">🃏 Concept Flashcards</h1>
    <p>Tap a card to flip it. Use the arrow keys or buttons to move through the deck.</p>
  </header>

  <div class="tool-wrap">
    <div class="deck-toolbar">
      <span class="deck-count" id="fc-count">0 / 0</span>
      <select id="fc-filter" class="nav-btn" aria-label="Filter by category">
        <option value="all">All categories</option>
      </select>
      <div class="deck-nav">
        <button class="nav-btn" id="fc-prev" type="button" aria-label="Previous card">←</button>
        <button class="nav-btn text" id="fc-shuffle" type="button">🔀 Shuffle</button>
        <button class="nav-btn" id="fc-next" type="button" aria-label="Next card">→</button>
      </div>
    </div>
    <div id="fc-deck"><!-- flashcards rendered by app.js --></div>
  </div>

  <script src="/assets/quiz-data.js"></script>
{FOOTER_HTML}

</body>
</html>'''


# ---------------------------------------------------------------------------
# Interview simulator page
# ---------------------------------------------------------------------------

def build_interview_html():
    return f'''{head("Mock Interview Simulator — DS Bridging Bootcamp", "Practice 40 real data science interview questions with model answers — free, no signup.")}
<body>
{render_nav(active="/interview.html")}

  <header class="tool-hero">
    <h1 id="content">🎤 Interview Simulator</h1>
    <p>Read the question out loud, answer it yourself, then reveal the model answer to compare.</p>
  </header>

  <div class="tool-wrap">
    <div class="deck-toolbar">
      <span class="deck-count" id="int-count">0 / 0</span>
      <div class="deck-nav">
        <button class="nav-btn" id="int-prev" type="button" aria-label="Previous question">←</button>
        <button class="nav-btn" id="int-next" type="button" aria-label="Next question">→</button>
      </div>
    </div>
    <div id="int-deck"><!-- interview cards rendered by app.js --></div>
  </div>

  <script src="/assets/quiz-data.js"></script>
{FOOTER_HTML}

</body>
</html>'''


# ---------------------------------------------------------------------------
# Projects page
# ---------------------------------------------------------------------------

def build_projects_html():
    return f'''{head("Capstone Projects — DS Bridging Bootcamp", "Six end-to-end data science capstone projects to build your portfolio — churn, forecasting, NLP, housing, GitHub analytics, and MLOps.")}
<body>
{render_nav(active="/projects.html")}

  <header class="tool-hero">
    <h1 id="content">💼 Capstone Projects</h1>
    <p>Six end-to-end projects mapped to the curriculum — build a portfolio employers actually read.</p>
  </header>

  <div class="proj-grid"><!-- project cards rendered by app.js --></div>

{FOOTER_HTML}

</body>
</html>'''


# ---------------------------------------------------------------------------
# RSS changelog
# ---------------------------------------------------------------------------

def build_rss_changelog():
    items = []
    for stem, label, emoji, *_rest in MODULES:
        items.append(
            f'      <item>\n        <title>{html.escape(label)}</title>\n'
            f'      <link>/lessons/{slug_for(stem)}.html</link>\n'
            f'      <description>Lesson on {html.escape(label.lower())}</description>\n'
            f'      <pubDate>{datetime.now().strftime("%a, %d %b %Y %H:%M:%S +0000")}</pubDate>\n'
            f'      </item>\n'
        )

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
    <lastBuildDate>{date}</lastBuildDate>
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
        "background_color": "#fbfaff",
        "theme_color": BRAND_COLOR,
        "orientation": "portrait-primary",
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
            {"name": "Lessons", "description": "Browse the curriculum", "url": "/index.html#all-lessons"},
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
    """Generate PWA icon PNGs at required sizes — bridge logo on gradient."""
    if Image is None:
        print("  [skip] Pillow not installed; PWA icons not generated")
        return
    icons_dir = SITE / "assets" / "icons"
    icons_dir.mkdir(parents=True, exist_ok=True)

    BRAND = (124, 92, 255)
    BRAND2 = (77, 208, 225)

    def lerp(a, b, t):
        return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

    def gradient_bg(size):
        img = Image.new("RGB", (size, size))
        px = img.load()
        denom = 2.0 * (size - 1) if size > 1 else 1.0
        for y in range(size):
            for x in range(size):
                px[x, y] = lerp(BRAND, BRAND2, (x + y) / denom)
        return img

    def rounded_mask(size, radius_ratio):
        m = Image.new("L", (size, size), 0)
        d = ImageDraw.Draw(m)
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=255)
        return m

    def draw_logo(d, size, scale_shape=1.0):
        s = size / 48.0 * scale_shape
        ox = (size - 48 * s) / 2.0
        oy = (size - 48 * s) / 2.0

        def P(x, y):
            return (ox + x * s, oy + y * s)

        w = max(2.0, 3.2 * s)
        lw = max(2.0, 2.2 * s)
        sw = max(1.5, 1.4 * s)
        INK = (255, 255, 255)

        for (bx, by, bh) in ((9, 12, 26), (35.8, 7, 31)):
            x0, y0 = P(bx, by)
            x1, y1 = P(bx + 3.2, by + bh)
            d.rounded_rectangle([x0, y0, x1, y1], radius=1.4 * s, fill=INK)
        d.line([P(4, 34), P(44, 27)], fill=INK, width=int(round(w)), joint="curve")
        p0, p1, p2, p3 = P(10.6, 13), P(18, 26), P(30, 22), P(37.4, 8.5)
        pts = []
        n = 40
        for i in range(n + 1):
            t = i / n
            mt = 1 - t
            x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
            y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
            pts.append((x, y))
        d.line(pts, fill=INK, width=int(round(lw)), joint="curve")
        for (cx, cy0, cy1) in ((15, 20, 33), (20, 22, 32), (25, 22, 31), (30, 20, 30)):
            d.line([P(cx, cy0), P(cx, cy1)], fill=INK, width=int(round(sw)))

    sizes = [72, 96, 128, 144, 152, 180, 192, 384, 512]
    for size in sizes:
        bg = gradient_bg(size)
        mask = rounded_mask(size, 0.22)
        out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        out.paste(bg, (0, 0), mask)
        d = ImageDraw.Draw(out)
        draw_logo(d, size)
        out.save(icons_dir / f"icon-{size}.png", "PNG")

    maskable_size = 512
    img = gradient_bg(maskable_size)
    d = ImageDraw.Draw(img)
    draw_logo(d, maskable_size, scale_shape=0.62)
    img.save(icons_dir / "icon-maskable-512.png", "PNG")
    print(f"  OK: generated {len(sizes) + 1} PWA icons in assets/icons/")


# ---------------------------------------------------------------------------
# Service worker
# ---------------------------------------------------------------------------

def build_sw():
    sw = r"""// Service Worker for DS Bridging Bootcamp — generated by build_site.py
const CACHE_NAME = "ds-bridging-v2";
const PRECACHE_URLS = [
  "/", "/index.html", "/manifest.json", "/rss-changelog.xml",
  "/assets/style.css", "/assets/app.js", "/assets/quiz-data.js", "/assets/glossary.json",
  "/glossary.html", "/flashcards.html", "/interview.html", "/certificate.html", "/projects.html",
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
# Build functions
# ---------------------------------------------------------------------------

def build_certificate_page():
    write_html(SITE / "certificate.html", build_certificate_html())

def build_flashcards_page():
    write_html(SITE / "flashcards.html", build_flashcards_html())

def build_interview_page():
    write_html(SITE / "interview.html", build_interview_html())

def build_modules_page():
    write_html(SITE / "modules.html", _modules_content())

def build_paths_page():
    write_html(SITE / "paths.html", _paths_content())

def build_projects_page():
    write_html(SITE / "projects.html", build_projects_html())

def _modules_content():
    """Interactive module explorer with category/difficulty filters."""
    # Build module cards HTML
    cards = []
    for stem, label, emoji, category, difficulty, hours, prereqs, desc in MODULES:
        slug = slug_for(stem)
        prereq_badge = ""
        if prereqs:
            prereq_badge = '<div class="mod-prereqs">Prereq: ' + ', '.join(prereqs) + '</div>'
        cards.append(f'''
        <article class="mod-card reveal" data-category="{category}" data-difficulty="{difficulty}" data-stem="{stem}">
          <div class="mod-header">
            <span class="mod-emoji">{emoji}</span>
            <span class="mod-diff">{difficulty}</span>
          </div>
          <h3><a href="/lessons/{slug}.html">{label}</a></h3>
          <p class="mod-desc">{desc}</p>
          <div class="mod-meta">
            <span class="mod-cat">{category}</span>
            <span class="mod-hours">{hours}</span>
          </div>
          {prereq_badge}
        </article>''')
    cards_html = "\n".join(cards)

    # Category options
    categories = sorted(set(m[3] for m in MODULES))
    cat_options = "\n".join(f'<option value="{c}">{c}</option>' for c in categories)

    # Difficulty options
    diff_options = '\n'.join(f'<option value="{d}">{d}</option>' for d in ["Beginner", "Intermediate"])

    content = f'''{head("Module Explorer — DS Bridging Bootcamp", "Browse and filter all 24 modules by category, difficulty, and estimated time.")}
<body>
{render_nav(active="/modules.html")}

  <header class="tool-hero">
    <h1 id="content">🗺️ Module Explorer</h1>
    <p>Filter the 24-module curriculum to find exactly what you want to learn next.</p>
  </header>

  <div class="tool-wrap">
    <div class="explore-filters">
      <label for="mod-category">Category</label>
      <select id="mod-category">{cat_options}</select>
      <label for="mod-difficulty">Difficulty</label>
      <select id="mod-difficulty">{diff_options}</select>
      <label for="mod-search">Search</label>
      <input type="text" id="mod-search" placeholder="Search modules…">
      <button id="mod-reset" type="button">Reset</button>
    </div>

    <div class="mod-grid" id="mod-grid">
      {cards_html}
    </div>

    <p class="mod-count" id="mod-count">{len(MODULES)} modules</p>
  </div>

<script>
(function() {{
  var grid = document.getElementById('mod-grid');
  var catSel = document.getElementById('mod-category');
  var diffSel = document.getElementById('mod-difficulty');
  var searchIn = document.getElementById('mod-search');
  var resetBtn = document.getElementById('mod-reset');
  var countEl = document.getElementById('mod-count');
  var cards = Array.from(grid.querySelectorAll('.mod-card'));

  function filter() {{
    var c = catSel.value;
    var d = diffSel.value;
    var q = (searchIn.value || '').toLowerCase();
    var shown = 0;
    cards.forEach(function(card) {{
      var matchCat = (c === 'all' || card.getAttribute('data-category') === c);
      var matchDiff = (d === 'all' || card.getAttribute('data-difficulty') === d);
      var text = (card.querySelector('h3').textContent + ' ' + card.querySelector('.mod-desc').textContent).toLowerCase();
      var matchSearch = text.indexOf(q) >= 0;
      var show = matchCat && matchDiff && matchSearch;
      card.style.display = show ? '' : 'none';
      if (show) shown++;
    }});
    countEl.textContent = shown + ' of ' + cards.length + ' modules';
  }}

  catSel.addEventListener('change', filter);
  diffSel.addEventListener('change', filter);
  searchIn.addEventListener('input', filter);
  resetBtn.addEventListener('click', function() {{
    catSel.value = 'all';
    diffSel.value = 'all';
    searchIn.value = '';
    filter();
  }});
  filter();
}})();
</script>

{FOOTER_HTML}

</body>
</html>'''

    write_html(SITE / "modules.html", content)
    return content

def _paths_content():
    """Learning path selector — guided journeys through the curriculum."""
    paths = [
        {
          "title": "Zero to Job-Ready (Full Path)",
          "emoji": "🎯",
          "description": "Complete all 24 modules in order. Best if you're starting from scratch or want zero gaps.",
          "modules": "Modules 0 → 23",
          "hours": "~100 hrs",
          "badge": "Full curriculum"
        },
        {
          "title": "Python & Data Foundations",
          "emoji": "🐍",
          "description": "Modules 0–5: Python, NumPy, Pandas, cleaning, EDA, statistics. Best if you're new to data work.",
          "modules": "Modules 0 → 5",
          "hours": "~18 hrs",
          "badge": "Foundations track"
        },
        {
          "title": "Machine Learning Core",
          "emoji": "🤖",
          "description": "Modules 6–12: feature engineering, regression, classification, evaluation, trees, clustering, neural nets.",
          "modules": "Modules 6 → 12",
          "hours": "~30 hrs",
          "badge": "ML track"
        },
        {
          "title": "Production & MLOps",
          "emoji": "☁️",
          "description": "Modules 21–23: Bash/Git, Spark, AWS deployment. Best if you already know ML and want engineering skills.",
          "modules": "Modules 21 → 23",
          "hours": "~12 hrs",
          "badge": "Engineering track"
        },
        {
          "title": "Job Readiness Sprint",
          "emoji": "💼",
          "description": "Modules 13 + interview prep + flashcards + capstone projects. Best if you're applying soon.",
          "modules": "Module 13 + tools",
          "hours": "~10 hrs",
          "badge": "Career track"
        },
    ]

    path_cards = "\n".join(f'''
    <article class="path-card reveal">
      <div class="path-header">
        <span class="path-emoji">{p["emoji"]}</span>
        <span class="path-badge">{p["badge"]}</span>
      </div>
      <h3>{p["title"]}</h3>
      <p>{p["description"]}</p>
      <div class="path-meta">
        <span><strong>Modules:</strong> {p["modules"]}</span>
        <span><strong>Time:</strong> {p["hours"]}</span>
      </div>
      <a href="/lessons/0-absolute-basics-python.html" class="btn btn-primary">Start Path →</a>
    </article>''' for p in paths)

    content = f'''{head("Learning Paths — DS Bridging Bootcamp", "Choose a guided learning path through the curriculum based on your goals.")}
<body>
{render_nav(active="/paths.html")}

  <header class="tool-hero">
    <h1 id="content">🛤️ Learning Paths</h1>
    <p>Not sure where to start? Pick a guided path that matches your goals.</p>
  </header>

  <div class="tool-wrap">
    <div class="path-grid">
      {path_cards}
    </div>

    <div class="path-note">
      <p><strong>Tip:</strong> Every module page shows a progress bar and "Open in Colab" badge, so you can run any lesson in the browser with one click. Your progress is saved in your browser — come back anytime and pick up where you left off.</p>
    </div>
  </div>

{FOOTER_HTML}

</body>
</html>'''

    write_html(SITE / "paths.html", content)
    return content

def generate_seo_files():
    """Generate sitemap.xml and robots.txt."""
    base = "https://ds-bridging-bootcamp.vercel.app"
    urls = ["/"]
    for i, (stem, label, emoji, *_rest) in enumerate(MODULES):
        if (NOTEBOKS / f"{stem}.ipynb").exists():
            slug = slug_for(stem)
            urls.append(f"/lessons/{slug}.html")
    for pg in ["certificate.html", "flashcards.html", "interview.html", "projects.html",
               "glossary.html", "modules.html", "paths.html", "rss-changelog.xml", "manifest.json"]:
        urls.append(f"/{pg}")

    sm_lines = ['<?xml version="1.0" encoding="utf-8"?>',
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for url in urls:
        sm_lines.append(f'  <url><loc>{base}{url}</loc></url>')
    sm_lines.append("</urlset>")
    write_html(SITE / "sitemap.xml", "\n".join(sm_lines))

    rb = f"""User-agent: *
Allow: /

Sitemap: {base}/sitemap.xml"""
    write_html(SITE / "robots.txt", rb)


def build():
    """Run the full build: lessons + all pages + RSS + PWA."""

    # 1. Start clean
    if LESSONS.exists():
        shutil.rmtree(LESSONS)
    LESSONS.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)

    # 1b. Propagate canonical CSS/JS/icons from scripts/site_assets (single source of truth)
    if SITE_ASSETS_SRC.is_dir():
        synced = 0
        for asset in SITE_ASSETS_SRC.iterdir():
            if asset.is_file():
                shutil.copy2(asset, ASSETS / asset.name)
                synced += 1
        print(f"  Synced {synced} asset(s) from scripts/site_assets/")

    # 2. Build index.html
    write_html(SITE / "index.html", build_index_html())

    # 3. Build lesson pages
    present = [(s, l, e, *_rest) for (s, l, e, *_rest) in MODULES if (NOTEBOKS / f"{s}.ipynb").exists()]
    print(f"Found {len(present)}/{len(MODULES)} notebooks present.")

    for idx, (stem, label, emoji, *_rest) in enumerate(present):
        path = NOTEBOKS / f"{stem}.ipynb"
        slug = slug_for(stem)
        title, body, text = parse_notebook(path, label, slug=slug)
        module_num = str(idx + 1)

        colab_url = f"https://colab.research.google.com/github/Kaks753/DS_bridging/blob/main/notebooks/{stem}.ipynb"

        prev_link = next_link = ""
        if idx > 0:
            ps, pl, pe, *_ = present[idx - 1]
            prev_link = f'<a class="pn prev" href="/lessons/{slug_for(ps)}.html" aria-label="Previous lesson: {html.escape(pl)}">← {html.escape(pl)}</a>'
        if idx < len(present) - 1:
            ns, nl, ne, *_ = present[idx + 1]
            next_link = f'<a class="pn next" href="/lessons/{slug_for(ns)}.html" aria-label="Next lesson: {html.escape(nl)}">{html.escape(nl)} →</a>'

        content = build_lesson_html(title, body, prev_link, next_link, module_num, label, slug, len(present), colab_url)
        write_html(LESSONS / f"{slug}.html", content)

    # 4. Build special pages
    build_certificate_page()
    build_flashcards_page()
    build_interview_page()
    build_modules_page()
    build_paths_page()
    build_projects_page()

    # 5. Build RSS changelog
    build_rss_changelog()

    # 6. Build PWA manifest + service worker
    build_pwa_manifest()
    build_pwa_icons()
    build_sw()

    # 7. Generate sitemap and robots.txt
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
