ALTER TABLE registrations ADD COLUMN qr_token TEXT;
ALTER TABLE registrations ADD COLUMN departed_at TEXT;
ALTER TABLE registrations ADD COLUMN qr_sms TEXT;
CREATE UNIQUE INDEX registrations_qr ON registrations(qr_token);
UPDATE registrations SET qr_token=lower(hex(randomblob(24))) WHERE status='registered' AND (fee=0 OR paid_at IS NOT NULL);
CREATE TRIGGER registration_qr_insert AFTER INSERT ON registrations
WHEN NEW.status='registered' AND (NEW.fee=0 OR NEW.paid_at IS NOT NULL)
BEGIN
 UPDATE registrations SET qr_token=lower(hex(randomblob(24))) WHERE id=NEW.id;
END;
CREATE TRIGGER registration_qr_issue AFTER UPDATE OF status,fee,paid_at ON registrations
WHEN NEW.qr_token IS NULL AND NEW.status='registered' AND (NEW.fee=0 OR NEW.paid_at IS NOT NULL)
BEGIN
 UPDATE registrations SET qr_token=lower(hex(randomblob(24))) WHERE id=NEW.id;
END;
CREATE TRIGGER registration_qr_revoke AFTER UPDATE OF status,fee,paid_at ON registrations
WHEN NEW.status<>'registered' OR (NEW.fee>0 AND NEW.paid_at IS NULL)
BEGIN
 UPDATE registrations SET qr_token=NULL,qr_sms=NULL,departed_at=NULL WHERE id=NEW.id;
END;
