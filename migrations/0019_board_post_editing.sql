ALTER TABLE hidden_board_posts ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1));

CREATE TABLE imported_board_edits (
  path TEXT PRIMARY KEY,
  aliases TEXT NOT NULL,
  requires_membership INTEGER NOT NULL CHECK (requires_membership IN (0,1)),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  content_blocks TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
