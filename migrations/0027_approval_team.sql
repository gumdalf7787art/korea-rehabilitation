CREATE TABLE approval_team_settings (
  id INTEGER PRIMARY KEY CHECK (id=1),
  submitter_id TEXT REFERENCES members(id),
  members_json TEXT NOT NULL CHECK (json_valid(members_json) AND json_type(members_json)='array'),
  revision TEXT NOT NULL
);

WITH previous_roles AS (
  SELECT submitter_id AS member_id, 0 AS reviewer FROM approval_submitter_settings
  UNION ALL
  SELECT json_extract(a.value,'$.memberId'), 1 FROM approval_line_settings l,json_each(l.approvers_json) a
), team AS (
  SELECT r.member_id,MAX(r.reviewer) AS reviewer
  FROM previous_roles r JOIN members m ON m.id=r.member_id
  WHERE m.withdrawn_at IS NULL GROUP BY r.member_id
)
INSERT INTO approval_team_settings(id,submitter_id,members_json,revision)
SELECT 1,(SELECT s.submitter_id FROM approval_submitter_settings s JOIN team t ON t.member_id=s.submitter_id),
  (SELECT json_group_array(json_object('memberId',member_id,'reviewer',reviewer)) FROM team),lower(hex(randomblob(16)));
