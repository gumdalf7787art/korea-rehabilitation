ALTER TABLE events ADD COLUMN content_blocks TEXT;
ALTER TABLE events ADD COLUMN registration_settings TEXT;
ALTER TABLE events ADD COLUMN sms_template TEXT NOT NULL DEFAULT '';

ALTER TABLE registrations ADD COLUMN applicant_details TEXT;
ALTER TABLE registrations ADD COLUMN registration_category TEXT;

CREATE TABLE conference_media (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  image_key TEXT NOT NULL,
  PRIMARY KEY(event_id, image_key)
);
CREATE INDEX conference_media_by_key ON conference_media(image_key);
