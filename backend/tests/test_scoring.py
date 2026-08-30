from app.scoring import (
    classify_tier,
    compute_health_score,
    find_anomalies,
    score_cadence,
    score_churn,
    score_entropy,
    score_hygiene,
)


def make_commit(sha="abc123", message="feat: add thing", author="alice",
                 date="2024-01-01T00:00:00Z", additions=10, deletions=5, files_changed=1):
    return {
        "sha": sha,
        "message": message,
        "author": author,
        "date": date,
        "additions": additions,
        "deletions": deletions,
        "files_changed": files_changed,
    }


def test_determinism_same_input_same_output():
    commits = [make_commit(sha=str(i), date=f"2024-01-{i+1:02d}T00:00:00Z") for i in range(10)]
    result_a = compute_health_score(commits)
    result_b = compute_health_score(commits)
    assert result_a["composite"] == result_b["composite"]
    assert result_a["dimensions"] == result_b["dimensions"]


def test_classify_tier_boundaries():
    assert classify_tier(make_commit(additions=10, deletions=10, files_changed=1)) == 1
    assert classify_tier(make_commit(message="docs: update readme", additions=300, deletions=0, files_changed=10)) == 1
    assert classify_tier(make_commit(additions=100, deletions=50, files_changed=2)) == 2
    assert classify_tier(make_commit(additions=500, deletions=0, files_changed=1)) == 3
    assert classify_tier(make_commit(additions=10, deletions=10, files_changed=6)) == 3


def test_hygiene_scores_conventional_commits():
    commits = [
        make_commit(message="feat: add x"),
        make_commit(message="fix: bug"),
        make_commit(message="wip"),
        make_commit(message="update stuff"),
    ]
    assert score_hygiene(commits) == 50.0


def test_hygiene_empty_list_is_perfect():
    assert score_hygiene([]) == 100.0


def test_churn_penalizes_pure_deletion():
    additive = [make_commit(additions=100, deletions=20) for _ in range(5)]
    deletion_heavy = [make_commit(additions=5, deletions=200) for _ in range(5)]
    assert score_churn(additive) > score_churn(deletion_heavy)


def test_entropy_rewards_spread_authors():
    solo = [make_commit(author="alice") for _ in range(10)]
    spread = [make_commit(author=f"dev{i % 5}") for i in range(10)]
    assert score_entropy(spread) > score_entropy(solo)


def test_cadence_penalizes_burstiness():
    steady = [make_commit(date=f"2024-01-{i+1:02d}T00:00:00Z") for i in range(10)]
    bursty_dates = [
        "2024-01-01T00:00:00Z", "2024-01-01T00:05:00Z", "2024-01-01T00:10:00Z",
        "2024-06-01T00:00:00Z", "2024-06-01T00:05:00Z",
        "2024-12-01T00:00:00Z",
    ]
    bursty = [make_commit(date=d) for d in bursty_dates]
    assert score_cadence(steady) > score_cadence(bursty)


def test_find_anomalies_flags_large_deletion_commit():
    normal = [make_commit(sha=str(i), additions=20, deletions=5) for i in range(5)]
    mass_delete = make_commit(sha="delete1", additions=5, deletions=400, files_changed=8)
    flagged = find_anomalies(normal + [mass_delete])
    assert any(f["sha"] == "delete1" for f in flagged)


def test_compute_health_score_shape():
    commits = [make_commit(sha=str(i)) for i in range(5)]
    result = compute_health_score(commits)
    assert 0 <= result["composite"] <= 100
    assert set(result["dimensions"].keys()) == {"churn", "hygiene", "cadence", "entropy", "anomalies"}
    assert sum(result["tiers"].values()) == len(commits)
