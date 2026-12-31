ALTER TABLE "plan_weeks" RENAME TO "plan_blocks";--> statement-breakpoint
ALTER TABLE "training_sessions" RENAME COLUMN "week_id" TO "block_id";--> statement-breakpoint
ALTER TABLE "plan_blocks" DROP CONSTRAINT "plan_weeks_plan_position_uq";--> statement-breakpoint
ALTER TABLE "training_sessions" DROP CONSTRAINT "training_sessions_week_position_uq";--> statement-breakpoint
ALTER TABLE "plan_blocks" DROP CONSTRAINT "plan_weeks_plan_id_training_plans_id_fk";
--> statement-breakpoint
ALTER TABLE "training_sessions" DROP CONSTRAINT "training_sessions_week_id_plan_weeks_id_fk";
--> statement-breakpoint
DROP INDEX "logs_one_per_session_per_athlete";--> statement-breakpoint
ALTER TABLE "logs" ADD COLUMN "block_id" uuid;--> statement-breakpoint
ALTER TABLE "logs" ADD COLUMN "week_number" integer;--> statement-breakpoint
ALTER TABLE "plan_blocks" ADD COLUMN "repetition_count" integer DEFAULT 4 NOT NULL;--> statement-breakpoint
ALTER TABLE "plan_blocks" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "logs" ADD CONSTRAINT "logs_block_id_plan_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."plan_blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_blocks" ADD CONSTRAINT "plan_blocks_plan_id_training_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."training_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_block_id_plan_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."plan_blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "logs_one_per_session_per_week_per_athlete" ON "logs" USING btree ("session_id","athlete_id","block_id","week_number");--> statement-breakpoint
CREATE UNIQUE INDEX "plan_blocks_plan_position_uq" ON "plan_blocks" USING btree ("plan_id","position") WHERE "plan_blocks"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "training_sessions_block_position_uq" ON "training_sessions" USING btree ("block_id","position") WHERE "training_sessions"."archived_at" is null;