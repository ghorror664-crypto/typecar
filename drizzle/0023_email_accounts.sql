CREATE TABLE typecar_accounts (
  subject TEXT PRIMARY KEY,
  pilot_id TEXT NOT NULL UNIQUE REFERENCES typecar_pilots(id) ON DELETE CASCADE
);
CREATE TABLE typecar_pilot_sessions (
  key_hash TEXT PRIMARY KEY,
  pilot_id TEXT NOT NULL REFERENCES typecar_pilots(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX typecar_session_expiry ON typecar_pilot_sessions(expires_at);
