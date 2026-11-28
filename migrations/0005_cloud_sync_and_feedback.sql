CREATE TABLE IF NOT EXISTS site_settings (
  id TEXT PRIMARY KEY,
  settings_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS saved_armies (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  game_system TEXT NOT NULL DEFAULT 'starcraft_tmg',
  faction TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_saved_armies_user ON saved_armies(user_id, updated_at);

CREATE TABLE IF NOT EXISTS community_threads (
  id TEXT PRIMARY KEY,
  author_id TEXT,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_community_updated ON community_threads(updated_at);

CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  organizer_id TEXT,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tournaments_updated ON tournaments(updated_at);

CREATE TABLE IF NOT EXISTS beta_feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  username TEXT NOT NULL,
  email TEXT,
  category TEXT NOT NULL DEFAULT 'bug',
  page_path TEXT NOT NULL DEFAULT '/',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_beta_feedback_status ON beta_feedback(status, created_at);
