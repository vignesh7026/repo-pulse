from typing import Optional

from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    repo_url: str = Field(..., description="Public GitHub repository URL")
    github_token: Optional[str] = None
    llm_api_key: Optional[str] = None
    llm_base_url: Optional[str] = None
    llm_model: Optional[str] = None


class CommitRecord(BaseModel):
    sha: str
    message: str
    author: str
    date: str
    additions: int
    deletions: int
    files_changed: int
    tier: int


class RepoMeta(BaseModel):
    owner: str
    name: str
    stars: int
    default_branch: str
    created_at: str
    pushed_at: str
    contributors: int


class FlaggedCommit(BaseModel):
    sha: str
    message: str
    author: str
    reason: str
    additions: int
    deletions: int


class AuthorCount(BaseModel):
    login: str
    commits: int


class DimensionScores(BaseModel):
    churn: float
    hygiene: float
    cadence: float
    entropy: float
    anomalies: float


class ScoreResult(BaseModel):
    composite: float
    dimensions: DimensionScores
    weights: dict[str, float]


class TierCounts(BaseModel):
    tier1: int
    tier2: int
    tier3: int


class AnalyzeResponse(BaseModel):
    repo: RepoMeta
    commits_analyzed: int
    score: ScoreResult
    tiers: TierCounts
    authors: list[AuthorCount]
    flagged_commits: list[FlaggedCommit]
    executive_summary: Optional[str] = None
    llm_error: Optional[str] = None
