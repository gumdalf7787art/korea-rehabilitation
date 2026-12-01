CREATE TABLE site_banners (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('popup','notice')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  image_key TEXT,
  starts_at TEXT,
  ends_at TEXT,
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1)),
  updated_at TEXT NOT NULL
);

CREATE TABLE hidden_board_posts (
  path TEXT PRIMARY KEY
);

ALTER TABLE files ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0,1));

CREATE TABLE gallery_posts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  image_key TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1)),
  updated_at TEXT NOT NULL
);
