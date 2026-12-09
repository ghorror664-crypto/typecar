CREATE TABLE typecar_pilot_test_tickets (
 id TEXT PRIMARY KEY NOT NULL,
 pilot_id TEXT NOT NULL REFERENCES typecar_pilots(id),
 passage TEXT NOT NULL,
 issued_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 started_at INTEGER,
 used_at INTEGER
);
