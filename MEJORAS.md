# Tarjetas de presentación (versión TAS) — lista de mejoras

Fork de [Swiish](https://github.com/MrCrin/swiish) v0.8.1 (AGPL-3.0). Este fork es público porque así lo exige
la licencia. "Swiish" es marca de su autor: este fork no se presenta como Swiish oficial y conserva el crédito
al proyecto original.

Rama de trabajo: `tas`. `master` queda igual que el original, para traer actualizaciones (`git fetch upstream`).

## Fase 1 (en curso)
| # | Mejora | Estado |
|---|---|---|
| 1.1 | Español como idioma por defecto (tarjeta pública y panel), con los textos en un archivo de traducciones para que las actualizaciones del original sean fáciles de integrar | Hecho (pendiente de probar el build) |
| 1.2 | Tema "TAS": fondo blanco y colores de marca. Arreglar el error por el que tocar un color cambia el tema a "custom" y vuelve al diseño gris de Swiish | Hecho (pendiente de probar el build) |
| 1.3 | Cambiar el logo de Swiish de la esquina por un texto discreto "con tecnología de Swiish" con enlace al proyecto (respeta la política de marca) | Hecho (pendiente de probar el build) |
| 1.4 | Captura de **contactos** (no oportunidades): formulario "Déjame tus datos" en la tarjeta, tabla `contacts`, webhook opcional (`CONTACT_WEBHOOK_URL`) y script de Windmill que crea/completa el contacto en Odoo | Hecho en código (pendiente de construir y probar en el navegador, y de pegar el script en Windmill) |

### Estado de la fase 1 (1.1 a 1.3, 2026-12-07)
- **1.1 i18n**: `src/i18n/{index,es,en}.js`. Diccionario indexado por el texto en inglés: `t('Save Contact')` -> "Guardar contacto"; con variables `t('Joined {date}', { date })`. Idioma por `REACT_APP_LANG` (se lee al construir el frontend) o `APP_LANG` (servidor); por defecto `es`. Si falta una traducción se muestra el inglés. App.js y server.js (errores, correos, vista previa, manifest) ya usan `t()`; `public/index.html` y `manifest.json` están en español. Fechas con `es-HN`.
- **1.2 Tema**: `src/theme/tas.js` (rojo TAS #C33E34, hover #A5332B, blanco/casi negro; colores en constantes al inicio del archivo). `theme_variant` ya solo guarda el diseño (tas/swiish/minimal); tocar colores no lo cambia. Valores viejos ("custom") caen en TAS. La paleta por defecto de la organización empieza con "rojo-tas".
- **1.3 Crédito**: componente `<Credito />` ("con tecnología de Swiish", enlaza al repo) en lugar del logo; los SVG siguen en `public/graphics`.
- Pendiente/ojo: enlace "Donar" (PayPal del autor de Swiish) en `VersionBadge`; textos técnicos de validación del servidor siguen en inglés; instalaciones existentes conservan su `theme_variant` guardado (cambiarlo en Ajustes > App Themes).

## Mejoras para vendedores (las 8 aprobadas)
| # | Mejora | ¿Swiish la trae? | Plan |
|---|---|---|---|
| 1 | Prospectos directo al CRM (Odoo), asignados al vendedor; la empresa conserva el contacto | No (solo "envíame tu número" por WhatsApp al vendedor) | Fase 1 (1.4) |
| 2 | Estadísticas por tarjeta y vendedor: visitas, contactos guardados, toques a WhatsApp/llamar/correo, prospectos | No | Fase 2: tabla de eventos en SQLite + panel |
| 3 | Agendar visita técnica o demo con enlace al calendario del vendedor | No (se podría poner como enlace suelto) | Fase 2: botón "Agendar visita" con URL por vendedor |
| 4 | Catálogo y confianza: brochure PDF, certificaciones/marcas, fotos de proyectos | Parcial (enlaces y banner) | Fase 2: sección de documentos y galería |
| 5 | NFC en carnet o sticker | Sí, sin cambios: se graba el enlace corto en un chip NFC | Fase 2: guía y botón "copiar enlace NFC" |
| 6 | Tarjeta en Apple Wallet / Google Wallet | No | Fase 3: requiere certificados de Apple/Google |
| 7 | Salida de un vendedor: desactivar su tarjeta (página "este contacto ya no está disponible, habla con TAS") y conservar sus prospectos | Parcial (se puede borrar el usuario) | Fase 2 |
| 8 | QR en firma de correo y fondo para Teams/Meet | No | Fase 2: generador de firma HTML y fondo con QR |

## Notas
- Licencia AGPL-3.0: cualquier cambio que se use en producción debe estar publicado en este repo.
- No usar el nombre ni el logo de Swiish en la marca de TAS.

## Fase 2 (2026-12-07): estado
Todo está en la rama `tas`. El servidor se probó de punta a punta con curl en una copia aparte (contactos, webhook, eventos,
estadísticas, CSV, tarjeta desactivada, borrado de usuario, subida de PDF). El frontend pasó `bun build --no-bundle`, ESLint
(sin errores) y un bundle de prueba con bun, **pero no se ha construido con `npm run build` ni probado en un navegador**.

| # | Mejora | Estado |
|---|---|---|
| 1.4 / 1 | Contactos: formulario, `contacts`, webhook, vista Contactos (admin: todos; usuario: los suyos) + CSV, script Windmill | Hecho (ver `integrations/windmill/README.md`) |
| 2 | Estadísticas: `card_events`, endpoint público de eventos, vista Estadísticas (7/30/90 días, por tarjeta y por vendedor) | Hecho |
| 7 | Tarjeta desactivada (admin) con datos generales de la organización y el formulario; contactos y estadísticas se conservan | Hecho |
| 3 | Agendar visita (URL https por tarjeta, evento `schedule`) | Hecho |
| 4 | Documentos PDF, certificaciones y marcas, proyectos (6 fotos); bloqueo `allow_trust_customisation` | Hecho |
| 5 | Botón "Copiar enlace NFC" + `docs/nfc.md` | Hecho |
| 8 | Firma de correo HTML con QR y fondo 1920x1080 para Teams/Meet (canvas, sin dependencias) | Hecho |
| 6 | Wallet | Pendiente (fase 3) |

### Variables de entorno nuevas (`.env.example`)
`CONTACT_WEBHOOK_URL`, `CONTACT_WEBHOOK_TOKEN`, `CONTACT_WEBHOOK_TIMEOUT_MS` (5000), `CONTACT_LIMIT_PER_HOUR` (5),
`MAX_DOCUMENT_SIZE` (10 MB), `UPLOAD_LIMIT_PER_HOUR` (30; el original traía 10).

### Migración
`migrations/20261207120000-add-contacts-and-events.js` (`contacts` y `card_events`, sin FOREIGN KEY a propósito). Se aplica sola al arrancar el servidor.

### Notas de diseño
- Archivos nuevos: `vendedor.js` (servidor), `src/vendedor/*` (interfaz). `server.js` y `App.js` solo tienen los ganchos, para facilitar las actualizaciones del original.
- Los datos nuevos de la tarjeta (`scheduleUrl`, `documents`, `certifications`, `projects`, `contactForm`, `disabled`) viven en el JSON de `cards.data`; no cambió la tabla `cards`.
- Solo un admin (owner) puede activar/desactivar una tarjeta; para los demás el servidor conserva el valor guardado.
- La API pública de una tarjeta desactivada no devuelve nombre, teléfono ni correo del vendedor (tampoco la vista previa, el manifiesto ni las metaetiquetas).
- Si se **borra** el usuario, su tarjeta se borra (ON DELETE CASCADE original) y la URL deja de existir; sus contactos y estadísticas sí se conservan. Para que la URL siga mostrando "ya no está disponible", **desactivar** en lugar de borrar.
- `share` está en la lista blanca de eventos pero la interfaz aún no lo dispara (reservado).

## Aviso de privacidad (2026-12-08)
- Ruta pública `/privacidad` (`src/vendedor/Privacidad.js`, texto de Lyra en `docs/aviso-privacidad.md`, sin etiquetas "A CONFIRMAR"). Datos variables por entorno: `PRIVACY_CONTACT_EMAIL`, `PRIVACY_ADDRESS`, `PRIVACY_UPDATED` (si faltan, texto neutro). El servidor los entrega en `/api/privacy-info`. `privacidad` quedó como slug reservado (no choca con códigos de 7 caracteres).
- Formulario: casilla nueva y texto corto (opción A) con enlace al aviso en pestaña nueva; textos en `es.js`.
- Consentimiento registrado: migración `20261208120000` agrega `consent_at` y `privacy_version` a `contacts` (constante `PRIVACY_VERSION` en `vendedor.js`; súbela cuando cambie el texto). Van en el CSV y en el webhook (`contact.consent_at`, `contact.privacy_version`). Contactos anteriores quedan en NULL.
- Enlace "Privacidad" junto al crédito en el pie de la tarjeta pública y de la tarjeta desactivada.
- Pendiente: Daniel debe definir las 3 variables, y el abogado revisar el texto (24 meses, 15 días hábiles, proveedores); el aviso está solo en español.
