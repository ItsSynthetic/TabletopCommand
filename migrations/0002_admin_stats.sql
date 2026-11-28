ALTER TABLE users ADD COLUMN is_to INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_seen_at TEXT;

CREATE TABLE IF NOT EXISTS match_events (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  user_id TEXT,
  game_system TEXT NOT NULL DEFAULT 'starcraft_tmg',
  play_mode TEXT NOT NULL DEFAULT 'guided',
  status TEXT NOT NULL DEFAULT 'active',
  p1_faction TEXT,
  p2_faction TEXT,
  winner TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_match_events_created ON match_events(created_at);
CREATE INDEX IF NOT EXISTS idx_match_events_room ON match_events(room_code);
