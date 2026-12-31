CREATE TABLE IF NOT EXISTS clubs (
  id TEXT PRIMARY KEY,
  slug TEXT,
  invite_code TEXT,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_clubs_invite ON clubs(invite_code);

CREATE TABLE IF NOT EXISTS user_match_history (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  user_id TEXT NOT NULL,
  game_system TEXT NOT NULL DEFAULT 'starcraft_tmg',
  p1_name TEXT,
  p2_name TEXT,
  p1_faction TEXT,
  p2_faction TEXT,
  p1_vp INTEGER NOT NULL DEFAULT 0,
  p2_vp INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  data_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_history_user_room ON user_match_history(user_id, room_code);
CREATE INDEX IF NOT EXISTS idx_history_user_updated ON user_match_history(user_id, updated_at);
