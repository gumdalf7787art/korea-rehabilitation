CREATE TABLE conference_handout_events (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  year INTEGER NOT NULL,
  season TEXT NOT NULL CHECK (season IN ('spring','fall','other')),
  event_date TEXT,
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1))
);

CREATE TABLE conference_handout_files (
  id TEXT PRIMARY KEY,
  event_slug TEXT NOT NULL REFERENCES conference_handout_events(slug),
  category TEXT NOT NULL CHECK (category IN ('complete','a','b','required','extra')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  byte_size INTEGER NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  downloads INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX conference_handout_files_event ON conference_handout_files(event_slug, position);
