"""Deterministic heuristic scoring engine.

Pure functions only: the same commit/repo telemetry always produces the
same score. No LLM or network calls happen in this module. Formulas and
weights are documented in SPEC.md and README.md.
"""

import math
import re
from datetime import datetime, timezone

WEIGHTS = {
    "churn": 0.25,
    "hygiene": 0.25,
    "cadence": 0.20,
    "entropy": 0.15,
    "anomalies": 0.15,
}

_CONVENTIONAL_RE = re.compile(
    r"^(feat|fix|refactor|docs|chore|test|style|perf|build|ci)(\([^)]*\))?!?:\s"
)
_DOC_CHORE_RE = re.compile(r"^(docs|chore)(\([^)]*\))?:\s")

TIER1_MAX_LINES = 50
TIER2_MAX_LINES = 250
TIER2_MAX_FILES = 5

ANOMALY_DELETION_RATIO = 0.7
ANOMALY_OUTLIER_MULTIPLIER = 3.0


def _parse_date(date_str: str) -> datetime | None:
    if not date_str:
        return None
    try:
        return datetime.fromisoformat(date_str.replace("Z", "+00:00")).astimezone(timezone.utc)
    except ValueError:
        return None


def classify_tier(commit: dict) -> int:
    """Docs/chore commits are always Tier 1 regardless of size. Otherwise,
    size (>250 lines) or breadth (>=5 files touched) escalates straight to
    Tier 3 even when the line count is small (e.g. a small edit scattered
    across many files is still reviewer-risky). Everything else falls
    through to the plain line-count check."""
    total_lines = commit["additions"] + commit["deletions"]
    message = commit.get("message", "")

    if _DOC_CHORE_RE.match(message):
        return 1
    if total_lines > TIER2_MAX_LINES or commit["files_changed"] >= TIER2_MAX_FILES:
        return 3
    if total_lines < TIER1_MAX_LINES:
        return 1
    return 2


def score_churn(commits: list[dict]) -> float:
    """Healthy repos have additions/deletions roughly proportionate to normal
    refactor activity; scores drop as a repo skews toward pure deletion
    (thrash/rot) or produces very large average diffs (runaway bloat)."""
    if not commits:
        return 100.0

    total_additions = sum(c["additions"] for c in commits)
    total_deletions = sum(c["deletions"] for c in commits)
    total_lines = total_additions + total_deletions
    if total_lines == 0:
        return 100.0

    deletion_share = total_deletions / total_lines
    # Penalize distance from a healthy ~35% deletion share (typical refactor
    # ratio); pure-addition or pure-deletion repos both lose points.
    imbalance_penalty = abs(deletion_share - 0.35) / 0.65 * 50

    avg_lines_per_commit = total_lines / len(commits)
    # Penalize very large average commit size (bloat / thrash), scaled so
    # 500+ average lines/commit maxes out the penalty.
    bloat_penalty = min(50, (avg_lines_per_commit / 500) * 50)

    score = 100 - imbalance_penalty - bloat_penalty
    return max(0.0, min(100.0, score))


def score_hygiene(commits: list[dict]) -> float:
    """Percentage of commits following Conventional Commits."""
    if not commits:
        return 100.0
    conventional = sum(1 for c in commits if _CONVENTIONAL_RE.match(c.get("message", "")))
    return round(100 * conventional / len(commits), 2)


def score_cadence(commits: list[dict]) -> float:
    """Rewards steady, regular commit intervals; penalizes burstiness
    (very high variance in inter-commit gaps) via the coefficient of
    variation of gap lengths."""
    dates = sorted(d for d in (_parse_date(c["date"]) for c in commits) if d is not None)
    if len(dates) < 3:
        return 100.0 if len(dates) > 0 else 0.0

    gaps_hours = [
        (dates[i] - dates[i - 1]).total_seconds() / 3600 for i in range(1, len(dates))
    ]
    mean_gap = sum(gaps_hours) / len(gaps_hours)
    if mean_gap == 0:
        return 100.0

    variance = sum((g - mean_gap) ** 2 for g in gaps_hours) / len(gaps_hours)
    stdev = math.sqrt(variance)
    coefficient_of_variation = stdev / mean_gap

    # CoV of 0 (perfectly regular) -> 100; CoV of 3+ (highly bursty/erratic) -> 0.
    score = 100 - min(100, (coefficient_of_variation / 3) * 100)
    return round(score, 2)


def score_entropy(commits: list[dict]) -> float:
    """Shannon entropy of commits-per-author, normalized against the
    maximum possible entropy for that author count. Low entropy (one
    dominant author) signals bus-factor risk; entropy near the max signals
    healthy contribution spread."""
    counts: dict[str, int] = {}
    for c in commits:
        counts[c["author"]] = counts.get(c["author"], 0) + 1

    total = sum(counts.values())
    if total == 0:
        return 0.0
    if len(counts) == 1:
        return 20.0  # single-author repos aren't "bad" but do carry bus-factor risk

    entropy = -sum((n / total) * math.log2(n / total) for n in counts.values())
    max_entropy = math.log2(len(counts))
    normalized = (entropy / max_entropy) * 100 if max_entropy > 0 else 0.0
    return round(normalized, 2)


def find_anomalies(commits: list[dict]) -> list[dict]:
    if not commits:
        return []

    lines_changed = [c["additions"] + c["deletions"] for c in commits]
    mean_lines = sum(lines_changed) / len(lines_changed)

    flagged = []
    for c, total in zip(commits, lines_changed):
        reasons = []
        tier = classify_tier(c)
        deletion_ratio = c["deletions"] / total if total > 0 else 0

        if tier == 3 and deletion_ratio > ANOMALY_DELETION_RATIO:
            reasons.append("Large diff dominated by deletions (possible mass removal)")
        if mean_lines > 0 and total > mean_lines * ANOMALY_OUTLIER_MULTIPLIER:
            reasons.append(f"Outlier size: {total} lines changed vs. repo average of {round(mean_lines)}")

        if reasons:
            flagged.append({**c, "reason": "; ".join(reasons)})

    return flagged


def score_anomalies(commits: list[dict], flagged: list[dict]) -> float:
    if not commits:
        return 100.0
    return round(100 - (len(flagged) / len(commits)) * 100, 2)


def compute_health_score(commits: list[dict]) -> dict:
    tiers = {"tier1": 0, "tier2": 0, "tier3": 0}
    tiered_commits = []
    for c in commits:
        tier = classify_tier(c)
        tiers[f"tier{tier}"] += 1
        tiered_commits.append({**c, "tier": tier})

    flagged = find_anomalies(commits)

    dimensions = {
        "churn": score_churn(commits),
        "hygiene": score_hygiene(commits),
        "cadence": score_cadence(commits),
        "entropy": score_entropy(commits),
        "anomalies": score_anomalies(commits, flagged),
    }

    composite = sum(dimensions[k] * WEIGHTS[k] for k in WEIGHTS)
    composite = round(max(0.0, min(100.0, composite)))

    author_counts: dict[str, int] = {}
    for c in commits:
        author_counts[c["author"]] = author_counts.get(c["author"], 0) + 1
    authors = [
        {"login": login, "commits": count}
        for login, count in sorted(author_counts.items(), key=lambda kv: -kv[1])
    ]

    return {
        "composite": composite,
        "dimensions": dimensions,
        "weights": WEIGHTS,
        "tiers": tiers,
        "tiered_commits": tiered_commits,
        "flagged_commits": flagged,
        "authors": authors,
    }
