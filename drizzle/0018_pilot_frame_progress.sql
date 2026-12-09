-- NULL marks an older profile whose cosmetics still need lazy initialization.
ALTER TABLE typecar_pilots ADD COLUMN frame_wpm INTEGER;
--> statement-breakpoint
ALTER TABLE typecar_pilots ADD COLUMN frame_seen_wpm INTEGER NOT NULL DEFAULT 0;
