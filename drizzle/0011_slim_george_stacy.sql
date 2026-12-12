ALTER TABLE "tasks" ADD COLUMN "source_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "tasks_source_key_unique" ON "tasks" USING btree ("source_key");