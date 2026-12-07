-- Bestenliste „Amt für Mittelabfluss“ (M10).
-- Ein Eintrag je Spielstand. Gespeichert werden nur das gewählte Pseudonym, die Kennzahlen und die Spielversion.

CREATE TABLE IF NOT EXISTS entries (
  save_key      TEXT PRIMARY KEY,          -- zufälliger Schlüssel des Spielstands (geheim, nie ausgeliefert)
  public_id     TEXT NOT NULL UNIQUE,      -- öffentliche Kennung, aus dem Schlüssel abgeleitet
  pseudonym     TEXT NOT NULL,
  version       TEXT NOT NULL,
  dienstjahre   INTEGER NOT NULL,
  abfluss       REAL,                      -- höchster Jahresabfluss in €
  abfluss_jahr  INTEGER,
  dezember      REAL,                      -- bester Dezember in €
  dezember_jahr INTEGER,
  rang          INTEGER,                   -- höchster erreichter Rang
  rang_jahre    INTEGER,                   -- Dienstjahre bis dorthin
  ruegen        INTEGER NOT NULL DEFAULT 0,
  projekt_jahre INTEGER,                   -- Haushaltsjahre des ältesten laufenden Projekts
  projekt       TEXT,
  created_at    INTEGER NOT NULL,          -- ms seit 1970
  updated_at    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS entries_abfluss ON entries (abfluss DESC, created_at, public_id);
CREATE INDEX IF NOT EXISTS entries_dezember ON entries (dezember DESC, created_at, public_id);
CREATE INDEX IF NOT EXISTS entries_rang ON entries (rang DESC, rang_jahre, created_at, public_id);
CREATE INDEX IF NOT EXISTS entries_ruegen ON entries (ruegen DESC, created_at, public_id);
CREATE INDEX IF NOT EXISTS entries_projekt ON entries (projekt_jahre DESC, created_at, public_id);

-- Rate-Limit: nur ein Hash aus geheimem Salz, Zeitfenster und IP-Adresse. Die Adresse selbst wird nie gespeichert,
-- und weil das Zeitfenster mit eingeht, lassen sich Hashes verschiedener Fenster nicht verknüpfen.
CREATE TABLE IF NOT EXISTS rate_limits (
  ip_hash     TEXT NOT NULL,
  time_window INTEGER NOT NULL,
  hits        INTEGER NOT NULL,
  PRIMARY KEY (ip_hash, time_window)
);
