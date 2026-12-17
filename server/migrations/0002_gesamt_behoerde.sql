-- Bestenliste: Kategorie „Gesamtverbrennung“ und selbst gewählter Behördenname.
ALTER TABLE entries ADD COLUMN gesamt REAL;
ALTER TABLE entries ADD COLUMN behoerde TEXT;
CREATE INDEX IF NOT EXISTS entries_gesamt ON entries (gesamt DESC, created_at, public_id);
