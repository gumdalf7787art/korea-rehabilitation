CREATE TABLE registrations_with_guests (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id),
  member_id TEXT REFERENCES members(id),
  status TEXT NOT NULL CHECK(status IN ('registered','waiting','cancelled')),
  fee INTEGER NOT NULL DEFAULT 0,
  paid_at TEXT,
  attended_at TEXT,
  created_at TEXT NOT NULL,
  applicant_details TEXT,
  registration_category TEXT,
  UNIQUE(event_id,member_id)
);

INSERT INTO registrations_with_guests
  (id,event_id,member_id,status,fee,paid_at,attended_at,created_at,applicant_details,registration_category)
SELECT id,event_id,member_id,status,fee,paid_at,attended_at,created_at,applicant_details,registration_category
FROM registrations;

DROP TABLE registrations;
ALTER TABLE registrations_with_guests RENAME TO registrations;
CREATE INDEX registrations_event ON registrations(event_id,status,created_at);
