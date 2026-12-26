CREATE TYPE "public"."mission_session_status" AS ENUM('ACTIVE', 'COMPLETED', 'CANCELLED', 'EXPIRED');--> statement-breakpoint
CREATE TABLE "mission_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"mission_id" uuid NOT NULL,
	"territory_id" uuid NOT NULL,
	"status" "mission_session_status" DEFAULT 'ACTIVE' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"last_latitude" double precision,
	"last_longitude" double precision,
	"last_accuracy_meters" double precision,
	"last_location_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "mission_sessions" ADD CONSTRAINT "mission_sessions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_sessions" ADD CONSTRAINT "mission_sessions_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_sessions" ADD CONSTRAINT "mission_sessions_territory_id_territories_id_fk" FOREIGN KEY ("territory_id") REFERENCES "public"."territories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mission_sessions_user_status_idx" ON "mission_sessions" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "mission_sessions_mission_idx" ON "mission_sessions" USING btree ("mission_id");--> statement-breakpoint
CREATE INDEX "mission_sessions_expires_at_idx" ON "mission_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "mission_sessions_one_active_per_user_uidx" ON "mission_sessions" USING btree ("user_id") WHERE "mission_sessions"."status" = 'ACTIVE';