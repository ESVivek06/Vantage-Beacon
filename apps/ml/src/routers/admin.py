"""
Internal admin endpoints — not exposed publicly.
Provides row counts and index sizes for pgvector monitoring per VAN-625.

Alert thresholds (from VAN-618 scaling plan):
  row count  > 10_000 → evaluate HNSW migration
  index size > 1 GB   → review HNSW migration timeline
"""
from __future__ import annotations
import logging
from fastapi import APIRouter
from ..database import acquire

logger = logging.getLogger(__name__)
router = APIRouter()

_ROW_COUNT_THRESHOLD = 10_000
_INDEX_SIZE_THRESHOLD_BYTES = 1_073_741_824  # 1 GB


@router.get("/db-health")
async def db_health() -> dict:
    """Return row counts and IVFFlat index sizes for monitoring."""
    async with acquire() as conn:
        profiles_count: int = await conn.fetchval('SELECT COUNT(*) FROM profiles WHERE "deletedAt" IS NULL')
        projects_count: int = await conn.fetchval('SELECT COUNT(*) FROM projects WHERE "deletedAt" IS NULL AND status = \'open\'')

        profiles_index_bytes: int | None = await conn.fetchval(
            "SELECT pg_relation_size('profiles_embeddingVector_ivfflat_idx')"
        )
        projects_index_bytes: int | None = await conn.fetchval(
            "SELECT pg_relation_size('projects_embeddingVector_ivfflat_idx')"
        )
        profiles_index_pretty: str | None = await conn.fetchval(
            "SELECT pg_size_pretty(pg_relation_size('profiles_embeddingVector_ivfflat_idx'))"
        )
        projects_index_pretty: str | None = await conn.fetchval(
            "SELECT pg_size_pretty(pg_relation_size('projects_embeddingVector_ivfflat_idx'))"
        )

    logger.info(
        "db_health row_count table=profiles count=%d",
        profiles_count,
    )
    logger.info(
        "db_health row_count table=projects count=%d",
        projects_count,
    )
    logger.info(
        "db_health index_size table=profiles size=%s",
        profiles_index_pretty,
    )
    logger.info(
        "db_health index_size table=projects size=%s",
        projects_index_pretty,
    )

    if profiles_count > _ROW_COUNT_THRESHOLD or projects_count > _ROW_COUNT_THRESHOLD:
        logger.warning(
            "ann_threshold_exceeded metric=row_count profiles=%d projects=%d threshold=%d — evaluate HNSW migration",
            profiles_count,
            projects_count,
            _ROW_COUNT_THRESHOLD,
        )

    for table, size_bytes in (("profiles", profiles_index_bytes), ("projects", projects_index_bytes)):
        if size_bytes and size_bytes > _INDEX_SIZE_THRESHOLD_BYTES:
            logger.warning(
                "ann_threshold_exceeded metric=index_size table=%s size_bytes=%d — review HNSW migration timeline",
                table,
                size_bytes,
            )

    return {
        "row_counts": {
            "profiles": profiles_count,
            "projects": projects_count,
        },
        "index_sizes": {
            "profiles_ivfflat": profiles_index_pretty,
            "projects_ivfflat": projects_index_pretty,
        },
        "thresholds": {
            "row_count_hnsw_eval": _ROW_COUNT_THRESHOLD,
            "index_size_hnsw_review": "1 GB",
        },
    }
