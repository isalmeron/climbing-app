-- One-time backfill: existing plans had one week per block, so keep that
-- duration and put every existing log in week 1 of its session's block.
UPDATE "plan_blocks" SET "repetition_count" = 1;--> statement-breakpoint
UPDATE "logs" AS l
SET "block_id" = s."block_id", "week_number" = 1
FROM "training_sessions" AS s
WHERE s."id" = l."session_id";
