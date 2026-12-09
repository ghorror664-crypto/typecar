CREATE TABLE IF NOT EXISTS typecar_pilot_photos (
  pilot_id TEXT PRIMARY KEY NOT NULL REFERENCES typecar_pilots(id) ON DELETE CASCADE,
  revision TEXT NOT NULL,
  jpeg_base64 TEXT NOT NULL CHECK(length(jpeg_base64) BETWEEN 16 AND 60000)
);
