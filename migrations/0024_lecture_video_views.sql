CREATE TABLE lecture_video_views (
  file_id TEXT NOT NULL REFERENCES lecture_video_cards(file_id) ON DELETE CASCADE,
  playback_id TEXT NOT NULL,
  PRIMARY KEY (file_id, playback_id)
) WITHOUT ROWID;
