# RepoPulse Lite

Paste a public GitHub repository URL. Get a deterministic 0–100 health score from a custom heuristic engine, plus an LLM-generated executive risk audit, rendered as an animated analytics dashboard.

**Live app:** https://frontend-pink-sigma-52.vercel.app
**Backend API:** https://repo-pulse.onrender.com (note: Render free tier spins down when idle — the first request after inactivity can take ~30-60s to cold-start)
**Spec:** [SPEC.md](./SPEC.md) — authored before implementation
**Dev log / AI tooling audit:** [DEVELOPMENT_LOG.md](./DEVELOPMENT_LOG.md)

---

## Architecture

```
frontend/   React + Vite + TypeScript + Tailwind v4 + Framer Motion + Recharts
backend/    FastAPI (Python) — GitHub client, scoring engine, LLM client, MCP server
```

```
User pastes GitHub URL
  → frontend validates format client-side
  → POST /api/analyze
  → backend validates + fetches repo/commit telemetry from GitHub REST API
  → deterministic heuristic engine scores telemetry (0–100 composite + 5 sub-scores)
  → heuristic summary (not raw diffs) sent to an OpenAI-compatible LLM for a narrative audit
  → combined JSON returned to frontend
  → dashboard renders gauge, radar, tiers, contributors, narrative, flagged commits
```

No database, no persistence layer — everything is session-scoped in the browser.

---

## Heuristic scoring engine

All formulas live in [`backend/app/scoring.py`](./backend/app/scoring.py) as pure, deterministic functions — same commit data always produces the same score, with no LLM or network calls involved. Weights and reasoning are also captured in [`SPEC.md`](./SPEC.md#4-deterministic-heuristic-scoring-engine).

### Commit tiering (baseline signal)

Evaluated in this order — docs/chore always wins, then size/breadth escalates to Tier 3, then the plain line-count fallback:

1. Message matches `docs:`/`chore:` → **Tier 1**, regardless of size.
2. `total_lines > 250` OR `files_changed >= 5` → **Tier 3** (a small edit scattered across many files is still reviewer-risky, so file count alone can escalate a commit even if line count is low).
3. `total_lines < 50` → **Tier 1**.
4. Otherwise → **Tier 2**.

### The five weighted dimensions

| Dimension | Weight | What it measures | How it's computed |
|---|---|---|---|
| **Code Churn** | 25% | Additions/deletions balance | Penalizes distance from a healthy ~35% deletion share (typical refactor ratio) *and* penalizes large average commit size (bloat/thrash), each capped at 50 points of penalty |
| **Commit Hygiene** | 25% | Conventional Commits adoption | `100 × (conventional commits / total)`, matched against `^(feat\|fix\|refactor\|docs\|chore\|test\|style\|perf\|build\|ci)(\(scope\))?:` |
| **Cadence** | 20% | Regularity of commit timing | `100 - min(100, (CoV of inter-commit gaps / 3) × 100)` — coefficient of variation of gap lengths; steady rhythm scores high, bursty/erratic activity scores low |
| **Author Entropy** | 15% | Contributor spread (bus-factor) | Shannon entropy of commits-per-author, normalized against `log2(distinct authors)`; a single-author repo scores 20 flat rather than 0, since solo repos aren't inherently unhealthy, just bus-factor-risky |
| **Anomalies** | 15% | Outlier/risky commits | `100 - (flagged / total) × 100`; a commit is flagged if it's Tier 3 *and* >70% deletions, or if its line count exceeds 3× the repo's mean |

**Composite score** = weighted sum of the five sub-scores, rounded, clamped to [0, 100].

**Why these weights?** Hygiene and churn are the two most visible, hardest-to-fake day-to-day discipline signals, so they're weighted highest and equally. Cadence and entropy matter but shouldn't tank a small or solo repo's score, so they're weighted lower. Anomalies act as a smaller penalty layer on top rather than a hard gate — one large refactor commit shouldn't dominate an otherwise healthy repo's score.

These weights are a config dict (`WEIGHTS` in `scoring.py`) — change them in one place if you disagree with the balance.

### Tests

```bash
cd backend
.venv/Scripts/python.exe -m pytest tests/ -v
```

9 tests cover determinism, tier boundaries, hygiene parsing, churn imbalance, entropy spread, cadence burstiness, and anomaly flagging.

---

## LLM executive audit

- Sends only the heuristic engine's **summary** (scores, weights, tier counts, flagged commits, top authors) to the LLM — never raw diffs or source code — to bound token cost and keep the narrative grounded in numbers that already exist.
- Provider-agnostic: any OpenAI-compatible `/chat/completions` endpoint works. Configure via `.env` (`LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`) or per-request via the UI's advanced fields. Defaults target **Groq Cloud** (`https://api.groq.com/openai/v1`, `openai/gpt-oss-120b`).
- If the LLM call fails (bad key, timeout, rate limit) the endpoint still returns the full deterministic result — `executive_summary: null` and `llm_error` describing what happened. The dashboard renders a clear non-fatal notice instead of blocking on it.

---

## Defensive backend behavior

| Situation | Response |
|---|---|
| Malformed / non-GitHub URL | `400` with a specific message, checked client-side too |
| Repo not found / private | `404` — "Repository not found. It may be private, misspelled, or deleted." |
| GitHub rate limit exhausted | `403` — "Add a GITHUB_TOKEN … to raise the limit from 60/hr to 5,000/hr." |
| GitHub/LLM timeout | `504` / graceful LLM degradation |
| Unhandled server error | `500` with a generic message — never a raw stack trace to the client |

---

## MCP server (bonus)

`backend/mcp_server.py` exposes `score_repo(repo_url, include_audit=False)` as an MCP tool, reusing the exact same `analyze_repository` pipeline the web API uses.

```bash
cd backend
.venv/Scripts/python.exe mcp_server.py
```

Point any MCP-compatible client (e.g. Claude Desktop's `mcpServers` config) at this script over stdio.

---

## Local setup

### Backend

```bash
cd backend
python -m venv .venv
./.venv/Scripts/python.exe -m pip install --only-binary=:all: -r requirements.txt   # Windows
# source .venv/bin/activate && pip install -r requirements.txt                       # macOS/Linux

cp .env.example .env
# fill in LLM_API_KEY (and optionally GITHUB_TOKEN) in .env

./.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # VITE_API_BASE_URL=http://localhost:8000
npm run dev
```

Visit `http://localhost:5173`.

### Environment variables

**`backend/.env`**
```
GITHUB_TOKEN=            # optional, raises GitHub rate limit 60/hr -> 5000/hr
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_MODEL=openai/gpt-oss-120b
LLM_API_KEY=             # required for the executive audit feature
ALLOWED_ORIGINS=http://localhost:5173
```

**`frontend/.env.local`**
```
VITE_API_BASE_URL=http://localhost:8000
```

No secrets are committed — `.env` files are gitignored; `.env.example` files document the required shape only.

---

## Deployment

- **Frontend** → Vercel: import the repo, set root directory to `frontend/`, set `VITE_API_BASE_URL` to the deployed backend URL.
- **Backend** → Render: new Web Service, root directory `backend/`, build command `pip install --only-binary=:all: -r requirements.txt`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, set `GITHUB_TOKEN`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, and `ALLOWED_ORIGINS` (the deployed frontend origin) as environment variables.

---

## Tech stack

React 19 · Vite · TypeScript · Tailwind CSS v4 · Framer Motion · Recharts · lucide-react · FastAPI · httpx · Pydantic · Groq (OpenAI-compatible LLM API) · MCP Python SDK

---

## AI tooling & process transparency

See [DEVELOPMENT_LOG.md](./DEVELOPMENT_LOG.md) for the full, candid breakdown of harness/tools used, human-vs-AI design split, and the actual roadblocks hit during the build (Python 3.14 wheel issues, a stale LLM model name, a tier-classification bug caught by its own unit test, Tailwind v4's API shift, and an MCP SDK v2 migration).
