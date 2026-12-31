-- Migration 0010: Persist user visual display preference ('immersive' default or 'simple')
ALTER TABLE users ADD COLUMN visual_mode TEXT DEFAULT 'immersive';
