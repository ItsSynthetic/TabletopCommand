ALTER TABLE users ADD COLUMN real_name TEXT;
ALTER TABLE users ADD COLUMN username_set INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_users_username_lower ON users(LOWER(username));
