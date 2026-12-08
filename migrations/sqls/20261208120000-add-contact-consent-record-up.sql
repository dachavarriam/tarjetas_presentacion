-- Registro del consentimiento: cuándo se aceptó y qué versión del aviso de privacidad estaba vigente.
-- Los contactos anteriores quedan con NULL (se captaron con la casilla y el texto anteriores).
ALTER TABLE contacts ADD COLUMN consent_at DATETIME;
ALTER TABLE contacts ADD COLUMN privacy_version TEXT;
