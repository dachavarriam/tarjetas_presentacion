"""
Contacto captado por la tarjeta digital -> Odoo (res.partner).

Script de Windmill (Python). Lo llama el webhook de la tarjeta (variable CONTACT_WEBHOOK_URL)
cada vez que un visitante llena "Déjame tus datos". Qué hace:

1. Valida el token (el mismo CONTACT_WEBHOOK_TOKEN de la tarjeta) y que haya consentimiento.
2. Busca un contacto (res.partner) por correo y, si no hay, por teléfono normalizado.
3. Si existe: completa SOLO los campos que estén vacíos (nunca pisa datos existentes).
   Si no existe: lo crea como persona (company_type = person).
4. Deja una nota en el chatter: "Contacto captado por tarjeta digital de <vendedor> (<fecha>): <mensaje>".
5. Devuelve {"partner_id": ..., "accion": "creado" | "actualizado" | "sin cambios"}.

Empresa: se guarda en el campo de texto `company_name` del contacto. Es lo más seguro: no crea
empresas nuevas ni enlaza (parent_id) a una empresa que quizá no sea la correcta, y así no se
llena Odoo de empresas duplicadas. Si más adelante quieren enlazar empresas, se hace a mano en Odoo
(botón "Create company" del contacto) o se extiende este script.

No toca oportunidades de CRM ni borra nada.
"""

import hmac
import html
import re
import xmlrpc.client
from datetime import datetime, timedelta
from typing import Optional, TypedDict

try:  # dentro de Windmill existe el paquete wmill
    import wmill
except ImportError:  # pragma: no cover (pruebas locales)
    wmill = None


class odoo(TypedDict):
    """Recurso de Windmill con los datos de conexión (créalo con ese tipo; ver README)."""
    url: str
    db: str
    username: str
    api_key: str


def _norm_email(value: Optional[str]) -> str:
    return (value or "").strip().lower()


def _digits(value: Optional[str]) -> str:
    return re.sub(r"\D", "", value or "")


def _phone_key(value: Optional[str]) -> str:
    """Clave para comparar teléfonos: los últimos 8 dígitos (ignora +504, espacios y guiones)."""
    d = _digits(value)
    return d[-8:] if len(d) >= 8 else d


def _phone_pattern(key: str) -> str:
    """Patrón =ilike que acepta cualquier separador entre dígitos: 99998888 -> %9%9%9%9%8%8%8%8%"""
    return "%" + "%".join(key) + "%"


def _check_token(token: str, token_variable: str) -> None:
    if not token:
        raise Exception("Falta el token")
    if wmill is None:
        raise Exception("wmill no disponible: no se puede validar el token")
    expected = wmill.get_variable(token_variable)
    if not expected or not hmac.compare_digest(str(token), str(expected)):
        raise Exception("Token inválido")


def _local_date(created_at: str) -> str:
    """La tarjeta manda la fecha en UTC ('2026-12-08 00:48:18'); en Honduras es UTC-6 (sin horario de verano)."""
    try:
        dt = datetime.strptime((created_at or "")[:19], "%Y-%m-%d %H:%M:%S") - timedelta(hours=6)
        return dt.strftime("%d/%m/%Y %H:%M")
    except ValueError:
        return created_at or datetime.utcnow().strftime("%d/%m/%Y")


def main(
    token: str,
    contact: dict,
    seller: Optional[dict] = None,
    organisation: Optional[dict] = None,
    assigned_to_organisation: bool = False,
    created_at: str = "",
    id: str = "",
    event: str = "",
    card_url: str = "",
    token_variable: str = "f/tarjetas/contacto_token",
    odoo: Optional[odoo] = None,
    odoo_resource_path: str = "f/tarjetas/odoo_tas",
):
    # El recurso de Odoo se puede pasar como parámetro (`odoo`) o, cuando llega por webhook (que
    # solo manda el cuerpo JSON), se lee de `odoo_resource_path`.
    seller = seller or {}
    _check_token(token, token_variable)
    if odoo is None:
        if wmill is None:
            raise Exception("Falta el recurso de Odoo")
        odoo = wmill.get_resource(odoo_resource_path)

    if contact.get("consent") is not True:
        raise Exception("El contacto no dio su consentimiento; no se guarda")

    name = (contact.get("name") or "").strip()
    email = _norm_email(contact.get("email"))
    phone = (contact.get("phone") or "").strip()
    company = (contact.get("company") or "").strip()
    message = (contact.get("message") or "").strip()
    if not name:
        raise Exception("Falta el nombre")
    if not email and not phone:
        raise Exception("Falta correo o teléfono")

    url = odoo["url"].rstrip("/")
    db = odoo["db"]
    common = xmlrpc.client.ServerProxy(f"{url}/xmlrpc/2/common")
    uid = common.authenticate(db, odoo["username"], odoo["api_key"], {})
    if not uid:
        raise Exception("Odoo rechazó las credenciales")
    models = xmlrpc.client.ServerProxy(f"{url}/xmlrpc/2/object")

    def call(model, method, args, kwargs=None):
        return models.execute_kw(db, uid, odoo["api_key"], model, method, args, kwargs or {})

    available = call("res.partner", "fields_get", [], {"attributes": ["type"]})
    phone_fields = [f for f in ("phone", "mobile") if f in available]
    read_fields = ["name", "email", "company_name", "parent_id"] + phone_fields

    # --- 1. Buscar: primero por correo, luego por teléfono ---
    partner = None
    if email:
        found = call("res.partner", "search_read", [[("email", "=ilike", email)]], {"fields": read_fields, "limit": 1, "order": "id"})
        partner = found[0] if found else None

    if not partner and phone and phone_fields:
        key = _phone_key(phone)
        if len(key) >= 7:
            domain = ["|"] * (len(phone_fields) - 1) + [(f, "=ilike", _phone_pattern(key)) for f in phone_fields]
            candidates = call("res.partner", "search_read", [domain], {"fields": read_fields, "limit": 20, "order": "id"})
            for cand in candidates:
                # El patrón con % puede dar falsos positivos: se confirma comparando dígitos
                if any(_phone_key(cand.get(f)) == key for f in phone_fields):
                    partner = cand
                    break

    # --- 2. Crear o completar vacíos ---
    updated = []
    if partner:
        partner_id = partner["id"]
        vals = {}
        if email and not partner.get("email"):
            vals["email"] = email
        if phone and phone_fields and not any(partner.get(f) for f in phone_fields):
            vals[phone_fields[0]] = phone
        if company and not partner.get("company_name") and not partner.get("parent_id"):
            vals["company_name"] = company
        if vals:
            call("res.partner", "write", [[partner_id], vals])
            updated = sorted(vals.keys())
        accion = "actualizado" if updated else "sin cambios"
    else:
        vals = {"name": name, "company_type": "person"}
        if email:
            vals["email"] = email
        if phone and phone_fields:
            vals[phone_fields[0]] = phone
        if company:
            vals["company_name"] = company
        # Vendedor responsable: solo si la tarjeta sigue activa y existe el usuario en Odoo
        seller_email = _norm_email(seller.get("email"))
        if seller_email and not assigned_to_organisation and "user_id" in available:
            users = call("res.users", "search_read", [["|", ("login", "=ilike", seller_email), ("email", "=ilike", seller_email)]], {"fields": ["id"], "limit": 1})
            if users:
                vals["user_id"] = users[0]["id"]
        partner_id = call("res.partner", "create", [vals])
        accion = "creado"

    # --- 3. Nota en el chatter ---
    seller_name = seller.get("name") or seller.get("slug") or "la organización"
    if assigned_to_organisation:
        seller_name = f"{seller_name} (tarjeta desactivada, asignado a la organización)"
    note = f"Contacto captado por tarjeta digital de {seller_name} ({_local_date(created_at)}): {message or '(sin mensaje)'}"
    call("res.partner", "message_post", [[partner_id]], {
        "body": html.escape(note),
        "message_type": "comment",
        "subtype_xmlid": "mail.mt_note",
    })

    return {"partner_id": partner_id, "accion": accion, "campos_actualizados": updated}
