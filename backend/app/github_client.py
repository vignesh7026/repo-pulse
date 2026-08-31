import asyncio

import httpx

MAX_COMMITS = 100
PER_PAGE = 100
GITHUB_API = "https://api.github.com"
COMMIT_DETAIL_CONCURRENCY = 20


class GitHubError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def _headers(token: str | None) -> dict:
    headers = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


async def _get(client: httpx.AsyncClient, url: str, headers: dict, params: dict | None = None) -> httpx.Response:
    try:
        resp = await client.get(url, headers=headers, params=params, timeout=15.0)
    except httpx.TimeoutException as exc:
        raise GitHubError(504, "GitHub API request timed out. Please try again.") from exc
    except httpx.RequestError as exc:
        raise GitHubError(502, f"Could not reach the GitHub API: {exc}") from exc

    if resp.status_code == 404:
        raise GitHubError(404, "Repository not found. It may be private, misspelled, or deleted.")
    if resp.status_code in (401, 403):
        remaining = resp.headers.get("x-ratelimit-remaining")
        if remaining == "0":
            raise GitHubError(
                403,
                "GitHub API rate limit exhausted. Add a GITHUB_TOKEN (server .env or the token "
                "field in the form) to raise the limit from 60/hr to 5,000/hr.",
            )
        raise GitHubError(403, "Access to this repository was denied by GitHub. It may be private.")
    if resp.status_code >= 500:
        raise GitHubError(502, "GitHub API is currently unavailable. Please try again shortly.")
    if resp.status_code >= 400:
        raise GitHubError(resp.status_code, f"GitHub API error: {resp.text[:200]}")

    return resp


async def fetch_repo_meta(client: httpx.AsyncClient, owner: str, repo: str, token: str | None) -> dict:
    headers = _headers(token)
    resp = await _get(client, f"{GITHUB_API}/repos/{owner}/{repo}", headers)
    data = resp.json()

    contributors_resp = await _get(
        client,
        f"{GITHUB_API}/repos/{owner}/{repo}/contributors",
        headers,
        params={"per_page": 1, "anon": "true"},
    )
    contributors_count = _count_from_link_header(contributors_resp) or len(contributors_resp.json())

    return {
        "owner": data["owner"]["login"],
        "name": data["name"],
        "stars": data.get("stargazers_count", 0),
        "default_branch": data.get("default_branch", "main"),
        "created_at": data.get("created_at", ""),
        "pushed_at": data.get("pushed_at", ""),
        "contributors": contributors_count,
    }


def _count_from_link_header(resp: httpx.Response) -> int | None:
    link = resp.headers.get("link")
    if not link:
        return None
    for part in link.split(","):
        if 'rel="last"' in part:
            url_part = part.split(";")[0].strip().strip("<>")
            query = httpx.URL(url_part).params
            page = query.get("page")
            if page and page.isdigit():
                return int(page)
    return None


async def fetch_commits(client: httpx.AsyncClient, owner: str, repo: str, token: str | None) -> list[dict]:
    headers = _headers(token)
    commits: list[dict] = []
    page = 1

    while len(commits) < MAX_COMMITS:
        resp = await _get(
            client,
            f"{GITHUB_API}/repos/{owner}/{repo}/commits",
            headers,
            params={"per_page": PER_PAGE, "page": page},
        )
        batch = resp.json()
        if not batch:
            break
        commits.extend(batch)
        if len(batch) < PER_PAGE:
            break
        page += 1

    commits = commits[:MAX_COMMITS]

    semaphore = asyncio.Semaphore(COMMIT_DETAIL_CONCURRENCY)
    detailed = await asyncio.gather(
        *[_fetch_commit_detail(client, owner, repo, c["sha"], headers, semaphore) for c in commits]
    )
    return detailed


async def _fetch_commit_detail(
    client: httpx.AsyncClient, owner: str, repo: str, sha: str, headers: dict, semaphore: asyncio.Semaphore
) -> dict:
    async with semaphore:
        resp = await _get(client, f"{GITHUB_API}/repos/{owner}/{repo}/commits/{sha}", headers)
    data = resp.json()
    stats = data.get("stats", {})
    commit_info = data.get("commit", {})
    author_login = (data.get("author") or {}).get("login") or commit_info.get("author", {}).get("name", "unknown")

    return {
        "sha": sha,
        "message": commit_info.get("message", ""),
        "author": author_login,
        "date": commit_info.get("author", {}).get("date", ""),
        "additions": stats.get("additions", 0),
        "deletions": stats.get("deletions", 0),
        "files_changed": len(data.get("files", []) or []),
    }
