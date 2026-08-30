import json

import httpx

SYSTEM_PROMPT = (
    "You are a senior engineering lead writing a short executive risk audit for a "
    "repository health dashboard. You are given a JSON summary produced by a "
    "deterministic scoring engine: a composite health score, five sub-dimension "
    "scores, tier counts, flagged/anomalous commits, and contributor distribution. "
    "Ground every claim strictly in these numbers — do not speculate about code you "
    "have not been shown, and never invent commits, files, or facts not present in "
    "the summary. Write 3-5 short paragraphs covering: (1) an overall verdict, "
    "(2) the 2-4 most notable strengths or risks with the specific numbers behind "
    "them, and (3) a closing note on commit hygiene. Plain prose, no headers, no "
    "bullet lists, no markdown."
)


class LLMError(Exception):
    pass


async def generate_executive_summary(
    heuristic_summary: dict, base_url: str, model: str, api_key: str
) -> str:
    if not api_key:
        raise LLMError("No LLM API key configured.")

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": json.dumps(heuristic_summary, default=str)},
        ],
        "temperature": 0.4,
        "max_tokens": 900,
    }
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(f"{base_url.rstrip('/')}/chat/completions", json=payload, headers=headers)
    except httpx.TimeoutException as exc:
        raise LLMError("LLM request timed out.") from exc
    except httpx.RequestError as exc:
        raise LLMError(f"Could not reach the LLM provider: {exc}") from exc

    if resp.status_code == 401:
        raise LLMError("LLM API key was rejected (invalid or expired).")
    if resp.status_code == 429:
        raise LLMError("LLM provider rate limit exceeded.")
    if resp.status_code >= 400:
        raise LLMError(f"LLM provider error ({resp.status_code}): {resp.text[:200]}")

    data = resp.json()
    try:
        return data["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, TypeError) as exc:
        raise LLMError("LLM returned an unexpected response shape.") from exc
