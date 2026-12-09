CREATE TABLE typecar_pilot_results (
 event_id TEXT PRIMARY KEY NOT NULL,
 pilot_id TEXT NOT NULL REFERENCES typecar_pilots(id),
 wpm INTEGER NOT NULL,
 created_at INTEGER NOT NULL
);
