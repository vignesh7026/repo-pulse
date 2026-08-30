import re

_GITHUB_URL_RE = re.compile(
    r"^https?://(www\.)?github\.com/(?P<owner>[A-Za-z0-9_.-]+)/(?P<repo>[A-Za-z0-9_.-]+?)"
    r"(\.git)?/?(/(tree|blob)/.*)?$"
)


class InvalidRepoUrlError(ValueError):
    pass


def parse_github_url(url: str) -> tuple[str, str]:
    """Parse an owner/repo pair out of a public GitHub URL.

    Accepts: https://github.com/owner/repo, with/without .git, trailing
    slash, or a /tree/<branch> or /blob/<branch>/... suffix.
    """
    url = url.strip()
    if not url:
        raise InvalidRepoUrlError("Repository URL is required.")

    match = _GITHUB_URL_RE.match(url)
    if not match:
        raise InvalidRepoUrlError(
            "That doesn't look like a public GitHub repository URL. "
            "Expected something like https://github.com/owner/repo"
        )

    owner, repo = match.group("owner"), match.group("repo")
    if not owner or not repo:
        raise InvalidRepoUrlError("Could not determine the repository owner and name from that URL.")

    return owner, repo
