CREATE TABLE lecture_video_cards (
  file_id TEXT PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
  thumbnail TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL CHECK(duration_seconds > 0)
);
