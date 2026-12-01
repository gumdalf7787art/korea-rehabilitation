ALTER TABLE members ADD COLUMN username TEXT COLLATE NOCASE;
CREATE UNIQUE INDEX members_username ON members(username) WHERE username IS NOT NULL;
ALTER TABLE members ADD COLUMN profession TEXT CHECK (profession IN ('rehab', 'resident', 'other_specialist', 'physician', 'non_physician'));
