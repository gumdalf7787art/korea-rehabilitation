CREATE TABLE approval_submitter_settings (
  id INTEGER PRIMARY KEY CHECK (id=1),
  submitter_id TEXT NOT NULL REFERENCES members(id),
  submitter_label TEXT NOT NULL,
  revision TEXT NOT NULL
);

CREATE TABLE approval_line_settings (
  id INTEGER PRIMARY KEY CHECK (id=1),
  approvers_json TEXT NOT NULL CHECK (json_valid(approvers_json)),
  revision TEXT NOT NULL
);

INSERT INTO approval_submitter_settings(id,submitter_id,submitter_label,revision)
SELECT id,submitter_id,submitter_label,revision FROM approval_settings;

INSERT INTO approval_line_settings(id,approvers_json,revision)
SELECT id,approvers_json,revision FROM approval_settings;
