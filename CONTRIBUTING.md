# Contributing to AuditX

Thanks for your interest in improving AuditX! Bug reports, ideas and pull requests are all welcome.

## Getting set up

**Backend** (Python 3.12 recommended)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env             # Windows: copy .env.example .env
uvicorn main:app --reload
```

**Frontend** (Node 22 recommended)

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

## Running the checks

```bash
cd backend && python -m pytest -q     # backend tests (no network needed)
cd frontend && npm run build          # frontend must build cleanly
```

The backend tests stub all network calls, so they run offline. Please add a test for any new check or scoring rule.

## Making a change

1. Fork the repository and create a branch from `main` (for example `fix/short-description`).
2. Keep each pull request focused on one change.
3. Run the checks above and make sure they pass.
4. Open a pull request and fill in the template. Explain *what* changed and *why*.

## Reporting bugs and requesting features

Use the issue templates. For bugs, include the steps to reproduce, what you expected and what actually happened.

## Code of conduct

Be respectful and constructive. Everyone is here to learn.
