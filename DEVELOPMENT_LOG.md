# Development Log — RepoPulse Lite

Kept candidly and specifically, per the assignment's AI Tooling Transparency requirement. This documents what was actually used, what was designed vs. generated, and the real roadblocks hit during the build — not a sanitized summary.

## 1. Harness / IDE

- **Claude Code**, running inside the VS Code native extension (agentic CLI harness), was the sole build environment for this project. All file creation, editing, terminal commands (git, npm, pip, pytest, playwright), and process management (starting/stopping the dev servers) were done through Claude Code's tool calls in one continuous session.
- No other IDE, Cursor, or Copilot was used.

## 2. LLMs / chatbots consulted

Two separate and unrelated LLM usages exist in this project — worth being explicit about the distinction:

1. **Build-time model**: Claude Sonnet 5 (via Claude Code) wrote the code, designed the scoring formulas within the constraints the PRD laid out, debugged failures, and authored this documentation.
2. **Runtime model** (a feature of the shipped app, not a build tool): Groq Cloud's `openai/gpt-oss-120b`, called from `backend/app/llm_client.py`, generates the executive risk audit narrative from the heuristic engine's summary. This is user-configurable — any OpenAI-compatible endpoint works.

## 3. Human-designed vs. AI-generated

- **Source documents**: the PRD (`RepoPulse_Lite_PRD.md`) and build prompt were supplied by the human author before any code was written, and adapted into `SPEC.md` first — spec-driven, per the assignment's bonus criterion.
- **Heuristic architecture** (5 weighted dimensions, the Tier 1/2/3 baseline, the specific formulas for churn imbalance/bloat, hygiene regex, cadence coefficient-of-variation, Shannon entropy normalization, and anomaly thresholds): the *dimensions themselves and their weights* were specified in the PRD; the exact mathematical formulas implementing each dimension were designed by Claude Code within those constraints, then validated with unit tests and tuned once against real repository data (`octocat/Hello-World`). This is the part a reviewer should scrutinize most closely — it is AI-designed math, not hand-derived by the human author, though every formula is documented with its reasoning in `SPEC.md` and the README rather than left as an opaque black box.
- **Boilerplate** (FastAPI scaffolding, Vite/React/Tailwind setup, Pydantic schemas, CORS wiring, the GitHub pagination client): entirely AI-generated, low-risk, standard patterns.
- **UI/motion design** (dark palette, gauge arc math, staggered entrance choreography, component layout): AI-generated to match the build prompt's explicit visual/motion bar (Framer Motion, custom SVG gauge, Recharts radar, staged loading sequence).
- **Verification**: every layer was actually run, not just written — backend unit tests executed (`pytest`, 9/9 passing), the FastAPI server was started and hit with real `curl` requests against a live public repo, and the React app was driven with a headless Playwright browser to screenshot the idle, loading, result, mobile, and error states before anything was marked done.

## 4. Key roadblocks and debugging log

- **Python 3.14 vs. pinned `pydantic-core`**: the local Python was 3.14.6, newer than PyO3's supported ceiling for the initially-pinned `pydantic==2.9.2`. `pip install` failed trying to build `pydantic-core` from source (maturin/cargo error). Fixed by relaxing `requirements.txt` to unpinned lower bounds (`pydantic>=2.9.2`, etc.) and installing with `--only-binary=:all:`, which resolved to `pydantic 2.13.5` with a prebuilt cp314 wheel.
- **Stale Groq model name**: the build prompt/PRD didn't specify an exact model, and the first guess (`llama-3.3-70b-versatile`) returned a live `404 model_not_found` from Groq's API. Queried `GET /v1/models` against the actual API key to get the real current catalog and switched the default to `openai/gpt-oss-120b`.
- **Tier classification ordering bug, caught by its own test**: the first `classify_tier` implementation checked "total_lines < 50" before checking the file-count threshold, so a commit with few changed lines spread across ≥5 files was misclassified as Tier 1 instead of Tier 3. A unit test (`test_classify_tier_boundaries`) written against the PRD's stated rule caught this immediately; fixed by re-ordering the checks so breadth (file count) or size can escalate to Tier 3 before the small-diff fallback applies.
- **Tailwind v4 API shift**: `npm install tailwindcss` pulled v4, which replaced the v3 `tailwind.config.js` + PostCSS setup with a `@tailwindcss/vite` plugin and CSS-native `@theme` tokens. Adjusted `vite.config.ts` and `index.css` accordingly instead of fighting it with a v3-style config.
- **MCP SDK v2 breaking change**: the classic `mcp.server.Server` + `@server.list_tools()`/`@server.call_tool()` decorator pattern (from older MCP SDK docs/examples) doesn't exist in the installed `mcp==2.1.1` — it raises `AttributeError: 'Server' object has no attribute 'list_tools'`. The package's own error message pointed to the fix: `FastMCP` was renamed to `MCPServer` (`mcp.server.mcpserver.MCPServer`) with a simpler `@mcp.tool()` decorator API. Rewrote `mcp_server.py` against the new API and verified `score_repo()` directly.
- **GitHub rate limit self-inflicted during testing**: running the same octocat/Hello-World analysis repeatedly through curl and Playwright (each call makes ~6 GitHub requests: repo meta, contributors, commit list, plus one detail call per commit) burned through the unauthenticated 60/hr limit during development. This wasn't a bug — it was live confirmation that the 403 "add a GITHUB_TOKEN" defensive error path actually fires correctly, screenshotted in `mobile.png` during testing (not committed).

## 5. What's left as a known limitation

- No automated frontend test suite (component tests) — verification was done via manual Playwright-driven browser screenshots of each state (idle, loading, result, mobile, validation error, API error) rather than a checked-in test file, given the build-window constraint. Backend scoring logic, the highest-risk/most-original part of the system, is unit-tested.
