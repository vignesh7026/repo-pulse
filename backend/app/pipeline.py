import httpx

from app.config import settings
from app.github_client import GitHubError, fetch_commits, fetch_repo_meta
from app.llm_client import LLMError, generate_executive_summary
from app.scoring import compute_health_score
from app.url_utils import InvalidRepoUrlError, parse_github_url


class AnalysisError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def _build_heuristic_summary(repo_meta: dict, score_result: dict, commits_count: int) -> dict:
    return {
        "repo": repo_meta,
        "commits_analyzed": commits_count,
        "composite_score": score_result["composite"],
        "dimension_scores": score_result["dimensions"],
        "dimension_weights": score_result["weights"],
        "tier_counts": score_result["tiers"],
        "flagged_commits": [
            {"sha": f["sha"][:7], "message": f["message"].splitlines()[0][:100], "reason": f["reason"]}
            for f in score_result["flagged_commits"]
        ],
        "top_authors": score_result["authors"][:10],
    }


async def analyze_repository(
    repo_url: str,
    github_token: str | None = None,
    llm_api_key: str | None = None,
    llm_base_url: str | None = None,
    llm_model: str | None = None,
) -> dict:
    try:
        owner, repo = parse_github_url(repo_url)
    except InvalidRepoUrlError as exc:
        raise AnalysisError(400, str(exc)) from exc

    token = github_token or settings.github_token or None

    async with httpx.AsyncClient() as client:
        try:
            repo_meta = await fetch_repo_meta(client, owner, repo, token)
            commits = await fetch_commits(client, owner, repo, token)
        except GitHubError as exc:
            raise AnalysisError(exc.status_code, exc.message) from exc

    if not commits:
        raise AnalysisError(422, "This repository has no commits to analyze.")

    score_result = compute_health_score(commits)
    heuristic_summary = _build_heuristic_summary(repo_meta, score_result, len(commits))

    executive_summary = None
    llm_error = None
    try:
        executive_summary = await generate_executive_summary(
            heuristic_summary,
            base_url=llm_base_url or settings.llm_base_url,
            model=llm_model or settings.llm_model,
            api_key=llm_api_key or settings.llm_api_key,
        )
    except LLMError as exc:
        llm_error = str(exc)

    return {
        "repo": repo_meta,
        "commits_analyzed": len(commits),
        "score": {
            "composite": score_result["composite"],
            "dimensions": score_result["dimensions"],
            "weights": score_result["weights"],
        },
        "tiers": score_result["tiers"],
        "authors": score_result["authors"],
        "flagged_commits": [
            {
                "sha": f["sha"],
                "message": f["message"].splitlines()[0] if f["message"] else "",
                "author": f["author"],
                "reason": f["reason"],
                "additions": f["additions"],
                "deletions": f["deletions"],
            }
            for f in score_result["flagged_commits"]
        ],
        "executive_summary": executive_summary,
        "llm_error": llm_error,
    }
