CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'direct',
  provider_sub TEXT,
  avatar_url TEXT,
  location TEXT NOT NULL DEFAULT 'Melbourne, Victoria',
  role TEXT NOT NULL DEFAULT 'member',
  tier TEXT NOT NULL DEFAULT 'free',
  password_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_provider_sub ON users(provider, provider_sub);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
