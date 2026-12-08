-- Contactos captados desde la tarjeta pública (mejora 1.4) y eventos de estadísticas (mejora 2).
--
-- A propósito NO llevan FOREIGN KEY a users/organisations: los contactos y las estadísticas
-- de un vendedor deben conservarse aunque se desactive o se borre su usuario (ON DELETE CASCADE
-- los habría borrado junto con él). Por eso guardan una copia del nombre y correo del vendedor.

CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  card_slug TEXT NOT NULL,
  short_code TEXT,
  user_id TEXT,
  organisation_id TEXT,
  seller_name TEXT,
  seller_email TEXT,
  assigned_to_org INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT,
  email TEXT,
  message TEXT,
  consent INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  webhook_status TEXT NOT NULL DEFAULT 'disabled',
  webhook_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_contacts_organisation ON contacts(organisation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id, created_at);

CREATE TABLE IF NOT EXISTS card_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_slug TEXT NOT NULL,
  short_code TEXT,
  user_id TEXT,
  organisation_id TEXT,
  event_type TEXT NOT NULL,
  visitor_hash TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_card_events_org ON card_events(organisation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_card_events_user ON card_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_card_events_card ON card_events(short_code, event_type, created_at);
