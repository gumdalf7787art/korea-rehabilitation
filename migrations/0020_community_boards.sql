CREATE TABLE community_board_posts (
  id TEXT PRIMARY KEY,
  board TEXT NOT NULL CHECK (board IN ('qa','consult')),
  author_id TEXT REFERENCES members(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  content_blocks TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX community_board_post_list ON community_board_posts(board,published,created_at DESC);

CREATE TABLE community_board_media (
  board TEXT NOT NULL CHECK (board IN ('qa','consult')),
  post_id TEXT NOT NULL REFERENCES community_board_posts(id) ON DELETE CASCADE,
  image_key TEXT NOT NULL,
  PRIMARY KEY (board,post_id,image_key)
);
CREATE INDEX community_board_media_image ON community_board_media(image_key);
