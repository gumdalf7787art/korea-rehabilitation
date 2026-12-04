CREATE TABLE bank_confirmed_dues (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id),
  year INTEGER NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  paid_at TEXT NOT NULL,
  confirmed_at TEXT NOT NULL,
  UNIQUE(member_id,year)
);
CREATE VIEW member_dues_records AS
SELECT d.id,d.member_id,d.year,d.amount,d.paid_at,d.confirmed_at,d.is_test FROM dues d
WHERE d.is_test=0 OR NOT EXISTS (SELECT 1 FROM bank_confirmed_dues b WHERE b.member_id=d.member_id AND b.year=d.year)
UNION ALL
SELECT id,member_id,year,amount,paid_at,confirmed_at,0 FROM bank_confirmed_dues;

CREATE TABLE barobill_sync (
  id INTEGER PRIMARY KEY CHECK(id=1),
  started_at TEXT NOT NULL,
  last_attempt_at TEXT,
  last_success_at TEXT,
  status TEXT NOT NULL DEFAULT 'waiting'
);

CREATE TABLE barobill_transactions (
  account_key TEXT NOT NULL,
  reference TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  collected_at TEXT NOT NULL,
  payment_year INTEGER NOT NULL,
  remark TEXT NOT NULL,
  payer_name TEXT NOT NULL,
  deposit INTEGER NOT NULL,
  withdrawal INTEGER NOT NULL,
  purpose TEXT NOT NULL,
  status TEXT NOT NULL,
  matched_id TEXT,
  PRIMARY KEY(account_key,reference)
);
CREATE INDEX barobill_transactions_recent ON barobill_transactions(occurred_at DESC);
CREATE INDEX registrations_bank_fee ON registrations(fee,status,created_at);

CREATE VIEW barobill_payment_candidates AS
SELECT b.account_key,b.reference,m.id AS target,
  (m.membership_type='regular' OR (m.membership_type IS NULL AND (m.profession IS NULL OR m.profession='rehab')))
  AND NOT EXISTS(SELECT 1 FROM member_dues_records d WHERE d.member_id=m.id AND d.year=b.payment_year AND d.is_test=0) AS payable
FROM barobill_transactions b JOIN members m ON replace(trim(m.name),' ','')=b.payer_name
WHERE b.status='pending' AND b.purpose='dues' AND b.deposit=100000 AND m.withdrawn_at IS NULL AND m.created_at<=b.occurred_at
UNION ALL
SELECT b.account_key,b.reference,r.id AS target,r.status='registered' AND r.paid_at IS NULL AS payable
FROM barobill_transactions b
JOIN registrations r ON r.fee=b.deposit AND r.status IN ('registered','waiting') AND r.created_at<=b.occurred_at
JOIN events e ON e.id=r.event_id AND e.is_test=0 AND e.published=1 AND b.occurred_at<=e.ends_at
LEFT JOIN members m ON m.id=r.member_id
WHERE b.status='pending' AND (b.purpose='conference-explicit' OR (b.purpose='conference' AND b.deposit<>100000))
  AND replace(trim(COALESCE(NULLIF(json_extract(CASE WHEN json_valid(r.applicant_details) THEN r.applicant_details END,'$.name'),''),m.name,'')),' ','')=b.payer_name
  AND b.payer_name<>'';

CREATE TRIGGER barobill_apply_payment AFTER INSERT ON barobill_transactions WHEN NEW.status='pending'
BEGIN
  UPDATE barobill_transactions SET matched_id=(
    SELECT CASE WHEN count(*)=1 AND max(payable)=1 THEN max(target) END
    FROM barobill_payment_candidates WHERE account_key=NEW.account_key AND reference=NEW.reference
  ) WHERE account_key=NEW.account_key AND reference=NEW.reference;

  INSERT INTO bank_confirmed_dues(id,member_id,year,amount,paid_at,confirmed_at)
  SELECT lower(hex(randomblob(16))),matched_id,payment_year,deposit,occurred_at,collected_at
  FROM barobill_transactions WHERE account_key=NEW.account_key AND reference=NEW.reference AND matched_id IS NOT NULL AND purpose='dues';

  UPDATE members SET approved_at=COALESCE(approved_at,NEW.collected_at) WHERE NEW.purpose='dues' AND id=(
    SELECT matched_id FROM barobill_transactions WHERE account_key=NEW.account_key AND reference=NEW.reference
  );

  UPDATE registrations SET paid_at=NEW.occurred_at WHERE NEW.purpose IN ('conference','conference-explicit') AND status='registered' AND id=(
    SELECT matched_id FROM barobill_transactions WHERE account_key=NEW.account_key AND reference=NEW.reference
  );

  UPDATE barobill_transactions SET status=CASE
    WHEN matched_id IS NULL THEN 'review' WHEN purpose='dues' THEN 'dues' ELSE 'conference' END
  WHERE account_key=NEW.account_key AND reference=NEW.reference;
END;
