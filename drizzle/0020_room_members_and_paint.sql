ALTER TABLE tc_room_players ADD COLUMN removed_by_host INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE tc_room_players ADD COLUMN car_color TEXT;
