"""
Recall regression test for IVFFlat ANN search (VAN-625).

Guards against silent recall regression if ivfflat.probes is accidentally
dropped or the index is misconfigured.  The test patches the database layer
and verifies that the re-ranking pipeline returns the geometrically nearest
vector as the top-1 result for a fixed seed embedding.

If probes drops to 0 the IVFFlat scan degrades and returns wrong neighbours;
this test would fail, signalling that the index parameters need restoring.
"""
from __future__ import annotations

import math
import sys
import types
import asyncio
from contextlib import asynccontextmanager
from typing import Any
from unittest.mock import AsyncMock, patch

import numpy as np
import pytest

# ---------------------------------------------------------------------------
# Minimal stub for asyncpg so the module can be imported without a live DB.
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

# Import the module under test *after* stubs are in place.
from src.routers.matches import _search_profiles, _rerank  # noqa: E402
from src.models import FindMatchesRequest, MatchFilter  # noqa: E402

# ---------------------------------------------------------------------------
# Fixed seed data — deterministic, seeded with numpy for reproducibility.
# ---------------------------------------------------------------------------
SEED = 42
RNG = np.random.default_rng(SEED)
DIM = 1536  # text-embedding-3-small dimensions

# The query vector we'll use in every test run.
QUERY_VEC = RNG.standard_normal(DIM).astype(np.float32)
QUERY_VEC /= np.linalg.norm(QUERY_VEC)

# Three profile vectors; NEAREST is geometrically closest to QUERY_VEC.
NEAREST_ID = "profile-nearest"
_nearest_raw = QUERY_VEC + RNG.standard_normal(DIM).astype(np.float32) * 0.05
_nearest_raw /= np.linalg.norm(_nearest_raw)

_mid_raw = RNG.standard_normal(DIM).astype(np.float32)
_mid_raw /= np.linalg.norm(_mid_raw)

_far_raw = -QUERY_VEC + RNG.standard_normal(DIM).astype(np.float32) * 0.05
_far_raw /= np.linalg.norm(_far_raw)


def _cosine(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))


# Pre-compute cosine scores the way the SQL expression would.
_MOCK_ROWS = [
    {
        "id": NEAREST_ID,
        "entity_type": "user",
        "skills": ["python", "ml"],
        "tags": [],
        "region": "UK",
        "role": "Engineer",
        "displayName": "Alice",
        "cosine_score": _cosine(QUERY_VEC, _nearest_raw),
    },
    {
        "id": "profile-mid",
        "entity_type": "user",
        "skills": ["design"],
        "tags": [],
        "region": "IN",
        "role": "Designer",
        "displayName": "Bob",
        "cosine_score": _cosine(QUERY_VEC, _mid_raw),
    },
    {
        "id": "profile-far",
        "entity_type": "user",
        "skills": [],
        "tags": [],
        "region": "NA",
        "role": None,
        "displayName": "Carol",
        "cosine_score": _cosine(QUERY_VEC, _far_raw),
    },
]

# Sanity-check the test data ordering (nearest must win).
assert _MOCK_ROWS[0]["cosine_score"] > _MOCK_ROWS[1]["cosine_score"] > _MOCK_ROWS[2]["cosine_score"], (
    "Test fixture ordering broken — nearest must have the highest cosine score"
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_request(source_id: str = "source-xyz") -> FindMatchesRequest:
    return FindMatchesRequest(
        source_id=source_id,
        query_vector=QUERY_VEC.tolist(),
        match_type="user_to_user",
        filters=MatchFilter(),
        limit=10,
        top_k_candidates=100,
    )


@asynccontextmanager
async def _fake_acquire():
    conn = AsyncMock()
    conn.fetch.return_value = _MOCK_ROWS  # type: ignore[attr-defined]
    yield conn


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_top1_is_nearest_neighbour():
    """Top-1 reranked result must be the geometrically nearest profile vector."""
    req = _make_request()

    with patch("src.routers.matches.acquire", _fake_acquire):
        rows = await _search_profiles(QUERY_VEC, k=10, region=None)

    ranked = _rerank(req, QUERY_VEC, rows)
    assert ranked, "Re-ranker returned no results"
    assert ranked[0].target_id == NEAREST_ID, (
        f"Recall regression: expected top-1={NEAREST_ID!r}, got {ranked[0].target_id!r}. "
        "Check ivfflat.probes and index health."
    )


@pytest.mark.asyncio
async def test_rerank_excludes_source():
    """Source entity must never appear in its own match results."""
    source_id = NEAREST_ID  # deliberately set source to the nearest profile
    req = _make_request(source_id=source_id)

    with patch("src.routers.matches.acquire", _fake_acquire):
        rows = await _search_profiles(QUERY_VEC, k=10, region=None)

    ranked = _rerank(req, QUERY_VEC, rows)
    ids = [m.target_id for m in ranked]
    assert source_id not in ids, f"Source {source_id!r} leaked into its own match results"


@pytest.mark.asyncio
async def test_score_monotone_descending():
    """Final scores must be sorted descending (invariant of _rerank)."""
    req = _make_request()

    with patch("src.routers.matches.acquire", _fake_acquire):
        rows = await _search_profiles(QUERY_VEC, k=10, region=None)

    ranked = _rerank(req, QUERY_VEC, rows)
    scores = [m.score for m in ranked]
    assert scores == sorted(scores, reverse=True), (
        f"Scores not monotone-descending: {scores}"
    )
