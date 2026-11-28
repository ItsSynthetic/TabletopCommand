CREATE TABLE IF NOT EXISTS match_rooms (
  room_code TEXT PRIMARY KEY,
  p1_user_id TEXT,
  p2_user_id TEXT,
  p1_username TEXT,
  p2_username TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_match_rooms_updated ON match_rooms(updated_at);
