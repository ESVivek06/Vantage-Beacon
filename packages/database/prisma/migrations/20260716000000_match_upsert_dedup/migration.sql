-- Migration: VAN-479 — add updatedAt column and unique dedup constraint on matches(sourceId, targetId)

-- 1. Deduplicate existing rows: keep the most recent row per (sourceId, targetId) pair.
--    We use a CTE to identify duplicate ids and delete the older ones first so the
--    unique index can be created cleanly.
DELETE FROM matches
WHERE id IN (
  SELECT id FROM (
    SELECT
      id,
      ROW_NUMBER() OVER (
        PARTITION BY "sourceId", "targetId"
        ORDER BY "matchedAt" DESC
      ) AS rn
    FROM matches
  ) ranked
  WHERE rn > 1
);

-- 2. Add updatedAt column (defaults to matchedAt for existing rows, then managed by @updatedAt trigger).
ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW();

-- Backfill existing rows so updatedAt reflects matchedAt rather than migration time.
UPDATE matches SET "updatedAt" = "matchedAt";

-- 3. Add unique constraint to enforce one match row per (sourceId, targetId) pair.
ALTER TABLE matches
  ADD CONSTRAINT matches_source_target_unique UNIQUE ("sourceId", "targetId");
