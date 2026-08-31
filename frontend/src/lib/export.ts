import type { AnalyzeResponse } from "../types";

export function buildTextSummary(result: AnalyzeResponse): string {
  const { repo, score, tiers, flagged_commits, executive_summary } = result;
  const lines = [
    `RepoPulse Lite — ${repo.owner}/${repo.name}`,
    `Health Score: ${score.composite}/100`,
    "",
    "Dimensions:",
    `  Churn:      ${Math.round(score.dimensions.churn)}/100`,
    `  Hygiene:    ${Math.round(score.dimensions.hygiene)}/100`,
    `  Cadence:    ${Math.round(score.dimensions.cadence)}/100`,
    `  Entropy:    ${Math.round(score.dimensions.entropy)}/100`,
    `  Anomalies:  ${Math.round(score.dimensions.anomalies)}/100`,
    "",
    `Tiers: T1=${tiers.tier1} T2=${tiers.tier2} T3=${tiers.tier3}`,
    `Flagged commits: ${flagged_commits.length}`,
    `Commits analyzed: ${result.commits_analyzed}`,
  ];

  if (executive_summary) {
    lines.push("", "Executive Audit:", executive_summary);
  }

  return lines.join("\n");
}

export function downloadJson(result: AnalyzeResponse) {
  const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `repopulse-${result.repo.owner}-${result.repo.name}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
