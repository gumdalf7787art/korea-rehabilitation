ALTER TABLE members ADD COLUMN withdrawn_at TEXT;

CREATE TRIGGER members_revoke_withdrawn_account
AFTER UPDATE OF withdrawn_at ON members
WHEN OLD.withdrawn_at IS NULL AND NEW.withdrawn_at IS NOT NULL
BEGIN
  DELETE FROM sessions WHERE member_id = NEW.id;
  DELETE FROM saved_files WHERE member_id = NEW.id;
  DELETE FROM watch_progress WHERE member_id = NEW.id;
  DELETE FROM unpaid_dues WHERE member_id = NEW.id;
END;
