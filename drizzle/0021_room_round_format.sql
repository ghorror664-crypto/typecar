ALTER TABLE tc_rooms ADD COLUMN race_mode TEXT NOT NULL DEFAULT 'words';
--> statement-breakpoint
ALTER TABLE tc_rooms ADD COLUMN race_amount INTEGER NOT NULL DEFAULT 15;
--> statement-breakpoint
ALTER TABLE tc_rooms ADD COLUMN timed_settled_round INTEGER NOT NULL DEFAULT 0;
