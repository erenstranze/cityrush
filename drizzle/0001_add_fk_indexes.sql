CREATE INDEX "activity_events_actor_idx" ON "activity_events" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "activity_events_territory_idx" ON "activity_events" USING btree ("territory_id");--> statement-breakpoint
CREATE INDEX "activity_events_mission_idx" ON "activity_events" USING btree ("mission_id");--> statement-breakpoint
CREATE INDEX "mission_completions_mission_idx" ON "mission_completions" USING btree ("mission_id");--> statement-breakpoint
CREATE INDEX "territory_influences_user_idx" ON "territory_influences" USING btree ("user_id");