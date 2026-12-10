# 5th Alexandria Engineers Job Fair Explorer & AI CV Tailor

A bilingual (Arabic-first with **Cairo** / English with **Open Sans**), Glassdoor-inspired job explorer and AI CV advisor built for the **5th Alexandria Engineers Syndicate Job Fair (ملتقى سوق العمل الهندسي الخامس)**.

- **Live Web App (GitHub Pages):** https://yassenramadan1.github.io/alex-engineers-job-fair-5/
- **Dataset:** **69 participating companies** (with official logos & Platinum / Gold / Silver partner tiers) and **497 open engineering positions** (including 46 internships and 69 shortlisted roles).

---

## Features

- **Scrapling Data Pipeline** (`scraper.py`, `fetch_logos.py`, `enrich_and_export.py`):
  - Uses [Scrapling](https://github.com/D4Vinci/Scrapling) to scrape the syndicate Facebook post metadata, follow the official job-fair directory, extract all 69 companies and 497 positions, and download all 69 official company logos.
  - Builds a clean relational SQLite database (`jobs.db`) enriched with multi-label engineering field tags and parsed years-of-experience bounds, plus `jobs_export.csv` and `jobs_export.json`.
- **Glassdoor-Style Bilingual Web App** (`web/`):
  - Arabic-first (`dir="rtl"`, **Cairo**) with instant one-click switch to English (`dir="ltr"`, **Open Sans**).
  - Filter by **Engineering Field** (10 disciplines) and **Years of Experience** (`Student/Internship`, `Fresh Grad`, `1`–`10+` years), plus live search and quick toggles (`Exact experience only`, `Internships`, `Shortlisted`).
  - Official company logos next to every company name and responsive master-detail layout.
- **Make My CV Fit This Position** (`cv_ocr.py`, `serve.py`, `web/app.js`):
  - Upload a CV as **PDF** (selectable text or scanned images), **PNG / JPG / WEBP**, **DOCX**, or **TXT**.
  - Runs local OCR via **RapidOCR (ONNXRuntime)** + **PyMuPDF** + **python-docx** when hosted locally via `serve.py`, and seamlessly falls back to direct Gemini multimodal PDF/image reading when hosted statically on GitHub Pages.
  - Enter your own **Google Gemini API key** (stored locally in your browser only if you opt in) to get a match score (`0–100`), overall strategic advice, section-by-section **Must Add** recommendations (Summary, Experience, Skills, Education, ATS) with copyable tailored rewrites, ATS keyword chips, and a job-fair booth pitch tip.

---

## Run Locally (with Local RapidOCR Server)

```bash
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python serve.py
# Open http://127.0.0.1:8765
```

### Re-scrape & Rebuild Database

```bash
.\.venv\Scripts\python scraper.py
.\.venv\Scripts\python fetch_logos.py
.\.venv\Scripts\python enrich_and_export.py
```

### CLI Database Queries

```bash
.\.venv\Scripts\python query_db.py --summary
.\.venv\Scripts\python query_db.py --list-companies
.\.venv\Scripts\python query_db.py --company "KAHRABA"
.\.venv\Scripts\python query_db.py --search "Electrical"
.\.venv\Scripts\python query_db.py --internships
```

---

## Google Analytics 4 (GA4) Setup

Custom GA4 event tracking is pre-wired in `web/analytics.js` and configured in `web/analytics-config.js`:

1. Create a **Web Data Stream** at https://analytics.google.com/ for `https://yassenramadan1.github.io/alex-engineers-job-fair-5/`.
2. Open `web/analytics-config.js` and replace `"G-XXXXXXXXXX"` with your Measurement ID (e.g. `"G-ABC123DEF4"`).
3. Commit and push to `main` — GitHub Pages deploys automatically in ~15 seconds.

**Tracked Custom Events** (privacy-safe — never logs CV text or API keys):
- `filter_field`, `filter_experience`, `search_jobs`, `filter_chip_toggle`, `filters_reset`
- `job_select`, `company_portal_click`
- `cv_tailor_open`, `cv_upload`, `cv_tailor_run`, `cv_tailor_success`, `cv_tailor_error`, `cv_rewrite_copy`
- `language_switch`, `about_open`, `creator_link_click`

Tip: Append `?ga_debug=1` to the URL to preview live `[GA4]` event logs in your browser DevTools console.

---

## Crafted By

**Yassen Ramadan Hassan** — Software Engineer (Android, Flutter & IT Systems)

- LinkedIn: https://www.linkedin.com/in/yassen-ramadan-hassan/
- GitHub: https://github.com/yassenRamadan1
- Portfolio: https://yassen-ramadan1-github-io.vercel.app
- Email: yassenr.hassan@gmail.com
