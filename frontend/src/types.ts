export interface RepoMeta {
  owner: string;
  name: string;
  stars: number;
  default_branch: string;
  created_at: string;
  pushed_at: string;
  contributors: number;
}

export interface DimensionScores {
  churn: number;
  hygiene: number;
  cadence: number;
  entropy: number;
  anomalies: number;
}

export interface ScoreResult {
  composite: number;
  dimensions: DimensionScores;
  weights: Record<string, number>;
}

export interface TierCounts {
  tier1: number;
  tier2: number;
  tier3: number;
}

export interface AuthorCount {
  login: string;
  commits: number;
}

export interface FlaggedCommit {
  sha: string;
  message: string;
  author: string;
  reason: string;
  additions: number;
  deletions: number;
}

export interface AnalyzeResponse {
  repo: RepoMeta;
  commits_analyzed: number;
  score: ScoreResult;
  tiers: TierCounts;
  authors: AuthorCount[];
  flagged_commits: FlaggedCommit[];
  executive_summary: string | null;
  llm_error: string | null;
}

export interface AnalyzeRequest {
  repo_url: string;
  github_token?: string;
  llm_api_key?: string;
  llm_base_url?: string;
  llm_model?: string;
}

export interface ApiError {
  detail: string;
}
