CREATE TABLE unpaid_dues (
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  year INTEGER NOT NULL CHECK (year >= 2000),
  PRIMARY KEY (member_id, year)
);
