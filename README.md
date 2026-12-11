# AuditX

AuditX is a website audit platform. Paste a public URL and it measures SEO,
performance, accessibility and basic security, scores each category with fixed
rules, and explains the top issues in plain language.

## How it works
1. Measure: Lighthouse (via Google PageSpeed Insights), HTML parsing and
   response-header checks supply the evidence.
2. Score: transparent weighted rules (SEO 25, Performance 30,
   Accessibility 25, Security 20). The same evidence always gives the same score.
3. Explain: Gemini explains verified findings and suggests fixes. It never
   changes a measurement or a score. If Gemini is unavailable, built-in
   rule-based advice is shown.

## Features
- Overall and per-category scores with filterable findings
- AI summary and prioritised "fix these first" list
- Audit history with a score-over-time chart
- Printable report (save as PDF)
- SSRF protection: private and local addresses are blocked and redirects re-checked

## Tech stack
React + Vite, FastAPI (Python), Google PageSpeed Insights (Lighthouse), Gemini API
## Keys (free tier)
- Gemini: create at https://aistudio.google.com/apikey
- PageSpeed: https://developers.google.com/speed/docs/insights/v5/get-started (recommended; without it Lighthouse is often rate limited)

## Run on your laptop (needs Python 3.10+ and Node.js 22+)
Terminal 1:

    cd backend
    python -m venv .venv
    .venv\Scripts\activate          (Mac/Linux: source .venv/bin/activate)
    pip install -r requirements.txt
    copy .env.example .env          (Mac/Linux: cp .env.example .env)
    # open .env and paste your keys
    uvicorn main:app --reload

Terminal 2:

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173

## Deploy
1. Push this folder to a GitHub repository. Do not commit .env.
2. Backend on Render (New > Web Service): Root Directory `backend`,
   Build `pip install -r requirements.txt`,
   Start `uvicorn main:app --host 0.0.0.0 --port $PORT`.
   Add GEMINI_API_KEY and PAGESPEED_API_KEY as environment variables.
3. Frontend on Vercel (New Project): Root Directory `frontend`,
   environment variable VITE_API_URL = your Render URL (no trailing slash).
4. In Render set FRONTEND_ORIGIN = your Vercel URL (no trailing slash) and redeploy.

A free backend may sleep when idle, so open it a few minutes before your demo.

## How scoring works
Pass = 1, warning = 0.5, fail = 0; a category score is the average of its tested checks.
Performance is the Lighthouse score. Overall weights: SEO 25, Performance 30,
Accessibility 25, Security 20. Untested categories are left out, never counted as passed.

## Current limits (say these in your viva)
- Audits one page, reading its HTML before JavaScript runs.
- Accessibility and security checks are basic and are not a full compliance or penetration test.
- History is stored in the browser; there is no login or database.
- Address checks block private networks, but do not defend against DNS rebinding.
- Future scope: MySQL, login, scheduled audits, multi-page crawling, axe-core.
