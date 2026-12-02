ALTER TABLE articles ADD COLUMN content_blocks TEXT;
ALTER TABLE gallery_posts ADD COLUMN content_blocks TEXT;

CREATE TABLE resource_board_posts (
  id TEXT PRIMARY KEY,
  board TEXT NOT NULL CHECK (board IN ('lecture','files')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  content_blocks TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1)),
  updated_at TEXT NOT NULL
);
CREATE INDEX resource_board_post_list ON resource_board_posts(board,published,updated_at DESC);

CREATE TABLE board_post_media (
  board TEXT NOT NULL CHECK (board IN ('notices','insurance','gallery','lecture','files')),
  post_id TEXT NOT NULL,
  image_key TEXT NOT NULL,
  PRIMARY KEY (board,post_id,image_key)
);
CREATE INDEX board_post_media_image ON board_post_media(image_key);
