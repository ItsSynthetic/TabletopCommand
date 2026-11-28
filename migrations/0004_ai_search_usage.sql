CREATE TABLE IF NOT EXISTS ai_search_usage (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_system TEXT NOT NULL DEFAULT 'starcraft_tmg',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ai_search_user_time ON ai_search_usage(user_id, created_at);
