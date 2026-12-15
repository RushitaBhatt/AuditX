# 🔍 AuditX — AI-Assisted Website Auditing Platform

[![CI](https://github.com/RushitaBhatt/AuditX/actions/workflows/ci.yml/badge.svg)](https://github.com/RushitaBhatt/AuditX/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

AuditX is an AI-assisted website auditing platform that evaluates websites across four important dimensions: SEO, performance, accessibility and security.

Users can submit a public website URL, receive audit scores, explore detected issues and get AI-generated explanations with actionable recommendations.

The platform combines rule-based auditing with Generative AI to make website analysis more understandable and useful.

## ✨ Key Features

### 1. Comprehensive Website Auditing
- SEO analysis
- Website performance evaluation
- Accessibility checks
- Basic security checks

### 2. Transparent Scoring System
- Generates an overall website score.
- Displays individual category scores.
- Uses weighted scoring rules.
- Provides consistent results for the same audit evidence.

### 3. AI-Powered Recommendations
- Explains detected issues in simple language.
- Suggests possible improvements.
- Prioritizes important fixes.
- Uses Gemini to explain verified audit findings.

### 4. Audit History
- Stores previous audit results in the browser.
- Displays score changes over time.
- Helps users track website improvements.

### 5. Report Generation
- Provides a printable audit report.
- Allows users to save the report as a PDF.

### 6. Security Protections
- Blocks private and local network addresses.
- Rechecks redirects to reduce SSRF risks.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend development |
| Vite | Frontend build tool |
| Python | Backend development |
| FastAPI | API development |
| Google PageSpeed Insights | Lighthouse performance data |
| Gemini API | AI explanations and recommendations |

## 📊 Scoring Methodology

AuditX uses a weighted scoring system.

| Category | Weight |
|---|---:|
| SEO | 25% |
| Performance | 30% |
| Accessibility | 25% |
| Security | 20% |

For individual rule-based checks:

- Pass = 1
- Warning = 0.5
- Fail = 0

Category scores are calculated from the tested checks. Performance uses the Lighthouse score. The overall score uses the category weights, with untested categories excluded rather than automatically treated as passed.

## ⚙️ Getting Started

### Prerequisites

- Python 3.10+
- Node.js 22+
- npm
- Gemini API key
- Google PageSpeed Insights API key (recommended)

### 1. Clone the repository

```bash
git clone https://github.com/RushitaBhatt/AuditX.git
```

### 2. Backend Setup

Navigate to the backend:

```bash
cd AuditX/backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it:

**Windows:**

```bash
.venv\Scripts\activate
```

**macOS/Linux:**

```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create your environment file:

**Windows:**

```bash
copy .env.example .env
```

**macOS/Linux:**

```bash
cp .env.example .env
```

Add your API keys to `.env` using the variable names provided in `.env.example`.

Start the backend:

```bash
uvicorn main:app --reload
```

### 3. Frontend Setup

Open a second terminal:

```bash
cd AuditX/frontend
```

Install dependencies:

```bash
npm install
```

Create the frontend environment file:

```bash
cp .env.example .env
```

Configure the API URL as required by the frontend configuration.

Start the frontend:

```bash
npm run dev
```

### 4. Open the Application

Visit:

```text
http://localhost:5173
```

The backend runs locally using FastAPI while the frontend provides the user interface.

## 🔑 API Configuration

AuditX uses:

- **Gemini API:** For explanations and recommendations.
- **Google PageSpeed Insights API:** For Lighthouse-based performance analysis.

Generate API keys through the official services:

- [Google AI Studio](https://aistudio.google.com/apikey)
- [Google PageSpeed Insights API](https://developers.google.com/speed/docs/insights/v5/get-started)

Never upload your `.env` file or expose API keys in your public repository.

## 📂 Project Structure

```text
AuditX/
│
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── .env.example
│
├── .gitignore
└── README.md
```

## ⚠️ Current Limitations

- Audits a single page using its HTML before JavaScript execution.
- Accessibility and security checks are basic and are not full compliance or penetration tests.
- Audit history is stored in the browser; user accounts and database-backed storage are not currently included.
- DNS rebinding is not fully mitigated by the current address checks.
- Performance analysis may be affected by external API rate limits.

## 🔮 Future Enhancements

- User authentication and personalized dashboards.
- Database-backed audit history.
- Multi-page website crawling.
- More advanced accessibility testing using axe-core.
- Scheduled website audits.
- More comprehensive security checks.
- Improved reporting and comparison features.

## 🧪 Running Tests

The backend has an offline test suite (all network calls are stubbed):

```bash
cd backend
pip install -r requirements-dev.txt
python -m pytest -q
```

## 🤝 Contributing

Contributions and suggestions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and guidelines.

1. Fork the repository.
2. Create a new branch.
3. Implement your changes.
4. Test the application.
5. Submit a pull request.

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

**Developed by [Rushita Bhatt](https://github.com/RushitaBhatt)**
