CREATE TABLE community_board_replies (
  post_id TEXT PRIMARY KEY REFERENCES community_board_posts(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  content_blocks TEXT,
  updated_at TEXT NOT NULL
);
INSERT INTO community_board_replies(post_id,body,updated_at)
SELECT id,legal_reply,COALESCE(legal_replied_at,updated_at)
FROM community_board_posts WHERE board='consult' AND length(trim(legal_reply))>0;

CREATE TABLE community_reply_media (
  post_id TEXT NOT NULL REFERENCES community_board_replies(post_id) ON DELETE CASCADE,
  image_key TEXT NOT NULL,
  PRIMARY KEY (post_id,image_key)
);
CREATE INDEX community_reply_media_image ON community_reply_media(image_key);
