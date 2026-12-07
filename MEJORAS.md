# Tarjetas de presentación (versión TAS) — lista de mejoras

Fork de [Swiish](https://github.com/MrCrin/swiish) v0.8.1 (AGPL-3.0). Este fork es público porque así lo exige
la licencia. "Swiish" es marca de su autor: este fork no se presenta como Swiish oficial y conserva el crédito
al proyecto original.

Rama de trabajo: `tas`. `master` queda igual que el original, para traer actualizaciones (`git fetch upstream`).

## Fase 1 (en curso)
| # | Mejora | Estado |
|---|---|---|
| 1.1 | Español como idioma por defecto (tarjeta pública y panel), con los textos en un archivo de traducciones para que las actualizaciones del original sean fáciles de integrar | En curso |
| 1.2 | Tema "TAS": fondo blanco y colores de marca. Arreglar el error por el que tocar un color cambia el tema a "custom" y vuelve al diseño gris de Swiish | En curso |
| 1.3 | Cambiar el logo de Swiish de la esquina por un texto discreto "con tecnología de Swiish" con enlace al proyecto (respeta la política de marca) | En curso |
| 1.4 | Captura de prospectos: formulario en la tarjeta (nombre, empresa, teléfono, correo, interés) que envía los datos a un webhook configurable (`LEAD_WEBHOOK_URL`), para crear la oportunidad en Odoo CRM asignada al vendedor (vía n8n/Windmill) | Pendiente |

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
