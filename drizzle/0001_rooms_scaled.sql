CREATE TABLE tc_rooms (
  code TEXT PRIMARY KEY,
  created_by TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  round INTEGER NOT NULL DEFAULT 0,
  start_at INTEGER NOT NULL DEFAULT 0,
  ends_at INTEGER NOT NULL DEFAULT 0,
  passage TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE tc_room_players (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL REFERENCES tc_rooms(code) ON DELETE CASCADE,
  key_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT,
  frame TEXT,
  pilot_id TEXT,
  eligible_round INTEGER NOT NULL,
  active_round INTEGER NOT NULL DEFAULT 0,
  pos INTEGER NOT NULL DEFAULT 0,
  finish INTEGER NOT NULL DEFAULT 0,
  accuracy INTEGER,
  updates INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  left_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE(code,key_hash)
);
--> statement-breakpoint
CREATE INDEX tc_room_players_roster ON tc_room_players(code,left_at,eligible_round,seq);
--> statement-breakpoint
CREATE INDEX tc_rooms_expiry ON tc_rooms(expires_at);
