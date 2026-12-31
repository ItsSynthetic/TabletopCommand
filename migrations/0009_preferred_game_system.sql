-- Migration 0009: Persist each user's last-selected game system across devices
ALTER TABLE users ADD COLUMN preferred_game_system TEXT DEFAULT NULL;
