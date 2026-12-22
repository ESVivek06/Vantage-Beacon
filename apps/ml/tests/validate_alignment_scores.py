"""
Profile Alignment Score validation sweep — VAN-917.

Runs the _rerank scoring pipeline against 5 synthetic profiles covering normal
cases, edge cases (empty skills, missing region), and availability signals.
Asserts non-trivial score distribution (stddev > 0.01 across the 5 candidates).

Usage:
    python3 -m tests.validate_alignment_scores
    # or from apps/ml/:
    python3 tests/validate_alignment_scores.py
"""
from __future__ import annotations

import sys
import types
from unittest.mock import AsyncMock

# ---------------------------------------------------------------------------
# Minimal stubs so the matches module can be imported without a live DB.
# ---------------------------------------------------------------------------
_asyncpg_stub = types.ModuleType("asyncpg")
_asyncpg_stub.Pool = object  # type: ignore[attr-defined]
_asyncpg_stub.Connection = object  # type: ignore[attr-defined]
sys.modules.setdefault("asyncpg", _asyncpg_stub)

_pgvector_stub = types.ModuleType("pgvector")
_pgvector_asyncpg = types.ModuleType("pgvector.asyncpg")
_pgvector_asyncpg.register_vector = AsyncMock()  # type: ignore[attr-defined]
sys.modules.setdefault("pgvector", _pgvector_stub)
sys.modules.setdefault("pgvector.asyncpg", _pgvector_asyncpg)

import numpy as np
from src.routers.matches import _rerank
from src.models import FindMatchesRequest, MatchFilter

# ---------------------------------------------------------------------------
# Fixed seed for reproducibility.
# ---------------------------------------------------------------------------
RNG = np.random.default_rng(42)
DIM = 1536

# A single query vector representing the "source" profile.
QUERY_VEC = RNG.standard_normal(DIM).astype(np.float32)
QUERY_VEC /= np.linalg.norm(QUERY_VEC)


def _cosine(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))


def _make_vec(noise_scale: float, sign: float = 1.0) -> np.ndarray:
    v = sign * QUERY_VEC + RNG.standard_normal(DIM).astype(np.float32) * noise_scale
    return (v / np.linalg.norm(v)).astype(np.float32)


# ---------------------------------------------------------------------------
# 5 test profiles covering diverse characteristics.
# ---------------------------------------------------------------------------
PROFILES = [
    {
        "id": "profile-strong-match",
        "entity_type": "user",
        "skills": ["Python", "Machine Learning", "NLP"],
        "tags": ["available", "open-to-work"],    # availability boost
        "region": "UK",
        "role": "ML Engineer",
        "displayName": "Alice Chen",
        "_vec": _make_vec(0.05),                  # very close to QUERY_VEC
    },
    {
        "id": "profile-good-match",
        "entity_type": "user",
        "skills": ["Python", "Data Science"],
        "tags": [],
        "region": "UK",
        "role": "Data Scientist",
        "displayName": "Ben Okafor",
        "_vec": _make_vec(0.30),                  # moderate distance
    },
    {
        "id": "profile-possible-match",
        "entity_type": "user",
        "skills": ["React", "TypeScript"],         # no skill overlap with ML query
        "tags": [],
        "region": "IN",                            # different region
        "role": "Frontend Engineer",
        "displayName": "Priya Shah",
        "_vec": _make_vec(0.70),
    },
    {
        "id": "profile-empty-skills",
        "entity_type": "user",
        "skills": [],                              # edge case: empty skills
        "tags": [],
        "region": "NA",
        "role": None,                              # edge case: missing role
        "displayName": "Unknown User",
        "_vec": _make_vec(0.50),
    },
    {
        "id": "profile-anti-match",
        "entity_type": "user",
        "skills": [],
        "tags": [],
        "region": "NA",
        "role": "Designer",
        "displayName": "Sam Wilson",
        "_vec": _make_vec(0.05, sign=-1.0),       # edge case: near-opposite vector
    },
]

# Attach cosine scores (simulating what the SQL <=> operator would return).
for p in PROFILES:
    p["cosine_score"] = _cosine(QUERY_VEC, p.pop("_vec"))  # type: ignore[arg-type]


def _make_request(required_skills: list[str] | None = None) -> FindMatchesRequest:
    return FindMatchesRequest(
        source_id="source-engineer-xyz",
        query_vector=QUERY_VEC.tolist(),
        match_type="user_to_user",
        filters=MatchFilter(
            region="UK",
            required_skills=required_skills or ["Python", "Machine Learning"],
        ),
        limit=10,
        top_k_candidates=100,
    )


def run_validation() -> None:
    req = _make_request()
    ranked = _rerank(req, QUERY_VEC, PROFILES)

    print("=" * 60)
    print("Profile Alignment Score — Validation Sweep (VAN-917)")
    print("=" * 60)
    print(f"Profiles evaluated  : {len(PROFILES)}")
    print(f"Results returned    : {len(ranked)}")
    print()

    scores = [m.score for m in ranked]
    print(f"{'Rank':<5} {'ID':<30} {'Score':<8} {'Band'}")
    print("-" * 65)
    for i, m in enumerate(ranked, 1):
        band = (
            "strong"   if m.score >= 0.90 else
            "good"     if m.score >= 0.75 else
            "possible" if m.score >= 0.50 else
            "weak"
        )
        print(f"{i:<5} {m.target_id:<30} {m.score:<8.4f} {band}")

    print()
    std = float(np.std(scores))
    minimum = float(np.min(scores))
    maximum = float(np.max(scores))
    spread = maximum - minimum
    print(f"Score stats  — min={minimum:.4f}  max={maximum:.4f}  stddev={std:.4f}  spread={spread:.4f}")
    print()

    # Edge-case log
    print("Edge case observations:")
    empty_skills = [m for m in ranked if m.target_id == "profile-empty-skills"]
    anti_match = [m for m in ranked if m.target_id == "profile-anti-match"]
    if empty_skills:
        em = empty_skills[0]
        print(f"  [empty-skills]  score={em.score:.4f}  reasons={em.explanation.top_reasons}")
    if anti_match:
        am = anti_match[0]
        print(f"  [anti-match]    score={am.score:.4f}  cosine={am.explanation.semantic_score:.4f}")

    print()

    # --- Assertions ---
    assert len(ranked) == len(PROFILES), (
        f"Expected {len(PROFILES)} results, got {len(ranked)} (source not in pool, so all should return)"
    )

    assert std > 0.01, (
        f"Score distribution is trivially flat (stddev={std:.4f}). "
        "Re-ranker may be broken or all candidates are identical."
    )

    scores_sorted = sorted(scores, reverse=True)
    assert scores == scores_sorted, "Scores are not monotone-descending — _rerank sort broken"

    # Strong match must rank #1.
    assert ranked[0].target_id == "profile-strong-match", (
        f"Expected profile-strong-match at rank 1, got {ranked[0].target_id}"
    )

    # Anti-match must rank last (cosine score near-negative).
    assert ranked[-1].target_id == "profile-anti-match", (
        f"Expected profile-anti-match at rank last, got {ranked[-1].target_id}"
    )

    print("All assertions passed.")
    print(f"  stddev={std:.4f} > 0.01  OK")
    print(f"  scores monotone-descending  OK")
    print(f"  strongest profile ranked #1  OK")
    print(f"  anti-match ranked last  OK")
    print()
    print("RESULT: PASS")


if __name__ == "__main__":
    run_validation()
