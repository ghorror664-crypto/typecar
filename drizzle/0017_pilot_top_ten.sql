CREATE INDEX IF NOT EXISTS typecar_pilot_top_ten ON typecar_pilots(best_wpm DESC, id ASC) WHERE best_wpm > 0 AND runs > 0;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS typecar_pilot_best_time ON typecar_pilot_results(pilot_id,wpm,created_at);
