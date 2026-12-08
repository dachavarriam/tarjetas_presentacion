# Contactos de la tarjeta -> Odoo (Windmill)

`odoo_contacto.py` recibe el contacto que un visitante deja en la tarjeta ("Déjame tus datos") y lo
crea o completa como contacto (`res.partner`) en Odoo, con una nota en el chatter. No crea
oportunidades, no borra nada y no pisa datos que ya existan.

Flujo: tarjeta -> webhook (`CONTACT_WEBHOOK_URL`) -> Windmill (este script) -> Odoo.

## Qué hace el script
- Valida el token y el consentimiento del visitante.
- Busca por correo; si no hay, por teléfono (compara los últimos 8 dígitos, ignora +504, espacios y guiones).
- Si existe: solo llena campos vacíos (correo, teléfono, empresa). Si no: lo crea como persona.
- Empresa: se guarda en el campo de texto `company_name`. Es lo más seguro: no crea empresas nuevas ni
  enlaza a una empresa que quizá no sea la correcta (evita duplicados). Si quieren enlazarlas, se hace a mano en Odoo.
- Al crear, asigna al vendedor como responsable (`user_id`) si su correo coincide con un usuario de Odoo
  (no lo hace si la tarjeta estaba desactivada).
- Nota en el chatter: "Contacto captado por tarjeta digital de <vendedor> (<fecha>): <mensaje>".
- Devuelve `{"partner_id": 123, "accion": "creado" | "actualizado" | "sin cambios"}`.

## Pasos en Windmill (workspace `wembla`)

1. **Resource type** (si no tienes uno de Odoo con estos campos): menú **Resources** > **Add resource type**.
   Nombre `odoo`, campos `url` (string), `db` (string), `username` (string), `api_key` (string, marcar como password).
2. **Resource**: **Resources** > **Add a resource** > tipo `odoo`. Path sugerido `f/tarjetas/odoo_tas`.
   Valores: URL de Odoo, base de datos, usuario y API key del usuario de soporte (no uses tu usuario con 2FA).
   Si usas otro path, cámbialo en el parámetro `odoo_resource_path` del script.
3. **Script**: **Home** > **+ Script** > **Python**. Pega el contenido de `odoo_contacto.py`.
   Path: `f/tarjetas/odoo_contacto`. Pulsa **Deploy**.
4. **Token del webhook**: abre el script ya desplegado > pestaña **Triggers** > **Webhooks** (o **Webhooks** en el panel
   lateral) > **Create a webhook-specific token** (alcance solo a este script). Copia el token: solo se muestra una vez.
5. **Variable con el mismo token** (el script lo compara por su cuenta): **Variables** > **+ New variable**.
   Path `f/tarjetas/contacto_token`, activa **Secret**, valor = el token del paso anterior.
6. **URL del webhook**: en la misma pestaña **Webhooks**, elige **Async** y **By path**. Será parecida a
   `https://windmill.wembla.com/api/w/wembla/jobs/run/p/f/tarjetas/odoo_contacto`. (Usa la asíncrona: responde al instante
   y el resultado se ve en **Runs**.)
7. **En el servidor de la tarjeta** (archivo `.env`) y reinicia la app:
   ```
   CONTACT_WEBHOOK_URL=https://windmill.wembla.com/api/w/wembla/jobs/run/p/f/tarjetas/odoo_contacto
   CONTACT_WEBHOOK_TOKEN=<el token del paso 4>
   ```
   La tarjeta manda el token en la cabecera `Authorization: Bearer ...` (lo valida Windmill) y dentro del JSON
   como `token` (lo valida el script).

## Probar
Con la URL y el token a mano (en tu terminal, el token no lo pegues en chats):

```
curl -X POST "$CONTACT_WEBHOOK_URL" \
  -H "Authorization: Bearer $CONTACT_WEBHOOK_TOKEN" -H "Content-Type: application/json" \
  -d '{"token":"'"$CONTACT_WEBHOOK_TOKEN"'","contact":{"name":"Prueba Tarjeta","company":"ACME","phone":"+504 9999-0000","email":"prueba@example.com","message":"Prueba","consent":true},"seller":{"name":"Vendedor","email":"vendedor@tas.example","slug":"vendedor"},"created_at":"2026-12-08 00:00:00"}'
```

Luego revisa en Windmill el menú **Runs** (debe salir en verde) y en Odoo el contacto "Prueba Tarjeta" con su nota.
Borra ese contacto de prueba en Odoo cuando termines.

## Si algo falla
- En el panel de la tarjeta, **Contactos** (admin) muestra el estado del webhook de cada contacto y el botón **Retry**.
- "Token inválido": la variable `f/tarjetas/contacto_token` no coincide con `CONTACT_WEBHOOK_TOKEN`.
- "Odoo rechazó las credenciales": revisa el resource (usuario con API key, base de datos correcta).
- Los contactos siempre quedan guardados en la tarjeta (tabla `contacts`) aunque Windmill o Odoo estén caídos.
