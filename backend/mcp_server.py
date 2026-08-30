"""MCP server exposing RepoPulse Lite's analysis pipeline as a callable
agent tool: score_repo(repo_url) -> the same heuristic score (and,
optionally, executive audit) the web app produces.

Run with: python mcp_server.py
Then point any MCP-compatible client (Claude Desktop, etc.) at this
script via stdio.
"""

from mcp.server.mcpserver import MCPServer

from app.pipeline import AnalysisError, analyze_repository

mcp = MCPServer("repopulse-lite")


@mcp.tool()
async def score_repo(repo_url: str, include_audit: bool = False) -> dict:
    """Analyze a public GitHub repository and return its deterministic
    0-100 health score (churn, hygiene, cadence, entropy, anomaly
    sub-scores), commit tier distribution, and flagged commits. Set
    include_audit=true to also generate the slower LLM executive risk
    audit narrative.
    """
    try:
        result = await analyze_repository(
            repo_url=repo_url,
            llm_api_key="" if not include_audit else None,
        )
    except AnalysisError as exc:
        return {"error": exc.message}

    if not include_audit:
        result["executive_summary"] = None
        result["llm_error"] = "Audit skipped (include_audit=false)."

    return result


if __name__ == "__main__":
    mcp.run()
