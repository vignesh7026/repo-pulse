# SPEC.md — RepoPulse Lite

**Version:** 1.0
**Status:** Authored before implementation (spec-driven workflow)
**Adapted from:** RepoPulse Lite PRD (Geopage Consultants, 48-Hour Technical & Agentic Assessment)

This document is the binding specification for the build. It is intentionally scoped down from the PRD's aspirational surface into what will actually be shipped in this pass, while preserving every requirement that is graded.

---

## 1. Product summary

RepoPulse Lite takes a public GitHub repository URL and produces:

1. A deterministic, explainable **0–100 Health Score** computed server-side by a custom heuristic engine (no LLM involved).
2. An **LLM-generated executive audit** (narrative risk summary) grounded in that same heuristic output.
3. An animated, responsive **analytics dashboard** presenting both.

## 2. Architecture

```
frontend/  React + Vite + TypeScript + Tailwind + Framer Motion + Recharts
backend/   FastAPI (Python) — GitHub client, scoring engine, LLM client, MCP server
```

- Frontend calls `POST /api/analyze` on the backend with a repo URL (+ optional GitHub token / LLM overrides).
- Backend: validates URL → fetches repo + commit telemetry from GitHub REST API → runs the deterministic scoring engine → sends the heuristic summary to an LLM (Groq, OpenAI-compatible) for a narrative audit → returns combined JSON.
- No persistence layer. Session-scoped, client-side state only.

## 3. GitHub ingestion

- Accepts `https://github.com/owner/repo`, with/without `.git`, trailing slash, or branch suffix.
- Fetches: repo metadata (stars, default branch, created/pushed_at, contributor count), and up to the most recent **100 commits** (bounded window — GitHub's commit-list endpoint doesn't include diff stats, so each commit requires its own detail request; 100 keeps real-world latency reasonable on a free-tier deployment while still giving the scoring engine a representative sample), each with message, author login, timestamp, and per-commit stats (additions/deletions/files changed via the commit detail endpoint).
- Paginates the GitHub REST API correctly (`per_page=100`, follows `Link` headers) up to the 200-commit cap.
- Optional `GITHUB_TOKEN` (server `.env`, or supplied per-request from the UI) raises the rate limit from 60/hr to 5,000/hr.

## 4. Deterministic heuristic scoring engine

Pure function of the fetched telemetry — same input always produces the same output. All weights live in one config object in `backend/app/scoring.py` and are documented below with the reasoning for each.

### 4.1 Commit tiering (baseline classification, feeds anomaly + churn signals)

| Tier | Rule |
|---|---|
| Tier 1 | `total_lines < 50` OR message matches `docs`/`chore` prefix |
| Tier 2 | `50 ≤ total_lines ≤ 250` AND `files_changed < 5` |
| Tier 3 | `total_lines > 250` OR `files_changed ≥ 5` |

Rationale: mirrors how reviewers informally triage diff size — small/doc changes are low-risk, mid-size changes are normal feature work, large multi-file changes carry the most review and regression risk.

### 4.2 Sub-dimensions (each normalized to 0–100)

| Dimension | Formula (informal) | Weight |
|---|---|---|
| **Code Churn Ratio** | `100 - min(100, churn_ratio_penalty)` where `churn_ratio_penalty` grows with the deletions/additions imbalance and with overall thrash (total lines changed per commit, averaged) — a repo that's all deletions or wildly bloated diffs scores low | 25% |
| **Commit Hygiene** | `100 * (conventional_commits / total_commits)`, where a commit message counts as conventional if it matches `^(feat|fix|refactor|docs|chore|test|style|perf|build|ci)(\(.+\))?:` | 25% |
| **Commit Cadence / Velocity** | `100 - burstiness_penalty`, derived from the coefficient of variation of inter-commit time gaps (low variance = steady cadence = high score; long silent gaps or extreme bursts are penalized) | 20% |
| **Author Entropy** | Shannon entropy of commits-per-author, normalized against `log2(distinct_authors)` (max entropy) — a single-author repo is expected to score lower on this axis (bus-factor), a healthy spread scores near 100 | 15% |
| **Anomaly Flags** | `100 - (flagged_commits / total_commits) * 100`, where a commit is flagged if it's Tier 3 with a deletions-heavy profile (>70% of changed lines are deletions) or an extreme outlier (>3× the repo's mean lines-changed) | 15% |

**Composite Health Score** = weighted sum of the five sub-scores, rounded to the nearest integer, clamped to [0, 100].

Weights were chosen so that hygiene and churn (the two most visible, most easily gamed-or-not signals of day-to-day discipline) dominate, cadence and entropy contribute meaningfully but don't overwhelm small/solo repos, and anomalies act as a smaller but present penalty layer rather than a hard gate.

### 4.3 Output shape

The engine returns: composite score, all five sub-scores, the weight table, tier counts, the list of flagged/anomalous commits (with reasons), and per-author commit counts — this is the "heuristic summary" sent to the LLM.

## 5. LLM executive audit

- Provider: OpenAI-compatible chat completions endpoint. Default configured for **Groq Cloud** (`https://api.groq.com/openai/v1`, model `llama-3.3-70b-versatile`), overridable via `.env` (`LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY`) or per-request UI fields.
- Input to the LLM is the heuristic summary JSON (scores, weights, tier counts, flagged commits, author distribution) — never raw diffs — to bound token usage and cost.
- Prompt instructs the model to produce a short structured narrative: overall verdict, top 2–4 risks/strengths grounded in the provided numbers, and a hygiene note. Enforced to stay grounded by explicitly feeding it only the computed summary, not source code.
- On LLM failure/timeout (network error, bad key, rate limit), the endpoint still returns the full deterministic result with `executive_summary: null` and an `llm_error` field describing what happened — this must never block or fail the whole request.

## 6. API contract

`POST /api/analyze`
```jsonc
// request
{ "repo_url": "https://github.com/owner/repo", "github_token": "optional", "llm_api_key": "optional", "llm_base_url": "optional", "llm_model": "optional" }

// response (200)
{
  "repo": { "owner": "...", "name": "...", "stars": 0, "default_branch": "main", "created_at": "...", "pushed_at": "...", "contributors": 0 },
  "commits_analyzed": 0,
  "score": { "composite": 0, "dimensions": { "churn": 0, "hygiene": 0, "cadence": 0, "entropy": 0, "anomalies": 0 }, "weights": { ... } },
  "tiers": { "tier1": 0, "tier2": 0, "tier3": 0 },
  "authors": [{ "login": "...", "commits": 0 }],
  "flagged_commits": [{ "sha": "...", "message": "...", "reason": "...", "additions": 0, "deletions": 0 }],
  "executive_summary": "string or null",
  "llm_error": "string or null"
}
```

Error responses use `{ "detail": "specific human-readable message" }` with the correct status code (400 invalid URL, 404 repo not found, 403 rate-limited, 504 upstream timeout).

## 7. Frontend

- Single-page app: URL input → staged loading sequence (`Fetching repository…` → `Analyzing commits…` → `Scoring health…` → `Generating executive audit…`) → dashboard.
- Dashboard components: animated score gauge (custom SVG arc, count-up), dimension breakdown chart (Recharts radar), tier distribution (stacked bar/donut), author entropy visualization, executive summary panel, flagged commits list.
- Dark-mode-first design system built on Tailwind with defined tokens (color, spacing, radius, shadow, type scale); Framer Motion for entrance/hover/press micro-interactions; `prefers-reduced-motion` fallback.
- Fully responsive (mobile + desktop).

## 8. Defensive requirements

- Client- and server-side URL validation before any network call.
- Specific error messages for: malformed URL, non-GitHub host, 404, private repo, rate-limit exhaustion (with an "add a token" hint), upstream timeout, LLM failure (non-fatal).
- No secrets in git history or client bundle; `.env` is gitignored, `.env.example` documents required vars with placeholder values.

## 9. Bonus scope included in this pass

- **MCP server** (`backend/mcp_server.py`): exposes a `score_repo` tool that runs the same ingestion + scoring pipeline (LLM audit optional) as a callable agent action, reusing the backend's own modules.

## 10. Explicitly out of scope (matches PRD non-goals)

- Private repo / OAuth support.
- Multi-repo comparison or historical trend persistence.
- Non-GitHub sources.

## 11. Acceptance checklist

- [ ] Deterministic engine gives identical output across repeated runs on the same input.
- [ ] All 5 dimensions + tiering implemented and documented with rationale.
- [ ] LLM call failure does not break the response.
- [ ] Invalid/private/404/rate-limited repos produce specific, readable errors — never a raw stack trace.
- [ ] No secrets committed.
- [ ] 8–15+ atomic Conventional Commits across the build.
- [ ] Dashboard is animated, responsive, dark-mode-first, with a custom gauge centerpiece.
- [ ] README documents formulas/weights and the AI tooling/harness audit log.
