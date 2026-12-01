ALTER TABLE dues ADD COLUMN confirmed_at TEXT;

UPDATE dues SET confirmed_at = paid_at;
