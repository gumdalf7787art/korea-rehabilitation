CREATE TABLE approval_superadmins (
  member_id TEXT PRIMARY KEY REFERENCES members(id)
);

CREATE TABLE approval_settings (
  id INTEGER PRIMARY KEY CHECK (id=1),
  submitter_id TEXT NOT NULL REFERENCES members(id),
  submitter_label TEXT NOT NULL,
  approvers_json TEXT NOT NULL CHECK (json_valid(approvers_json)),
  revision TEXT NOT NULL
);

CREATE TABLE approval_documents (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES members(id),
  author_label TEXT NOT NULL,
  author_name TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  submitted_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX approval_documents_status_date ON approval_documents(status,submitted_at);
CREATE INDEX approval_documents_author ON approval_documents(author_id,submitted_at);

CREATE TABLE approval_steps (
  document_id TEXT NOT NULL REFERENCES approval_documents(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position>0),
  member_id TEXT NOT NULL REFERENCES members(id),
  role_label TEXT NOT NULL,
  member_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  note TEXT NOT NULL DEFAULT '',
  decided_at TEXT,
  PRIMARY KEY(document_id, position),
  UNIQUE(document_id, member_id)
);
CREATE INDEX approval_steps_member ON approval_steps(member_id,document_id);

CREATE TABLE approval_attachments (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES approval_documents(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  size INTEGER NOT NULL CHECK (size>0)
);
CREATE INDEX approval_attachments_document ON approval_attachments(document_id);

CREATE TRIGGER approval_step_decision
AFTER UPDATE OF status ON approval_steps
WHEN OLD.status='pending' AND NEW.status IN ('approved','rejected')
BEGIN
  UPDATE approval_documents
  SET status=NEW.status,decided_at=NEW.decided_at
  WHERE id=NEW.document_id AND status='pending' AND (NEW.status='rejected' OR NOT EXISTS (
    SELECT 1 FROM approval_steps WHERE document_id=NEW.document_id AND status='pending'
  ));
END;
