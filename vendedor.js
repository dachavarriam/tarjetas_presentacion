// Mejoras para vendedores (versión TAS): captura de contactos, estadísticas, tarjeta desactivada,
// documentos PDF y utilidades para sanear los campos nuevos de la tarjeta.
//
// Vive en su propio archivo para que server.js (que se actualiza desde el proyecto original)
// tenga pocos cambios. Se registra con registerVendedorRoutes(app, deps) justo antes del
// manejador de errores. Las tablas `contacts` y `card_events` no tienen FOREIGN KEY a propósito
// (ver la migración): los datos del vendedor se conservan aunque se desactive o borre su usuario.

const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const validator = require('validator');
const { body, param, query, validationResult } = require('express-validator');

// --- Constantes ---------------------------------------------------------------------------
// Versión del aviso de privacidad vigente (fecha en que cambió el texto). Se guarda con cada contacto.
// Si se edita el aviso (src/vendedor/Privacidad.js), actualiza esta fecha.
const PRIVACY_VERSION = '2026-12-08';

// Eventos que la tarjeta pública puede registrar. 'contact_form' lo registra solo el servidor.
const CLIENT_EVENT_TYPES = ['view', 'save_contact', 'whatsapp', 'call', 'email', 'link', 'share', 'qr', 'schedule'];
const ALL_EVENT_TYPES = [...CLIENT_EVENT_TYPES, 'contact_form'];
const STATS_PERIODS = [7, 30, 90];

const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|curl|wget|python|java\/|go-http|headless|lighthouse|monitor|uptime|pingdom|scan/i;

const MAX_DOCUMENTS = 5;
const MAX_CERTIFICATIONS = 12;
const MAX_PROJECTS = 6;

// --- Saneado de campos de la tarjeta -------------------------------------------------------

const clean = (value, max) => (typeof value === 'string' ? value.trim().substring(0, max) : '');

// Solo URLs https (agenda). Devuelve '' si no es válida.
function sanitizeHttpsUrl(value) {
  const v = clean(value, 500);
  if (!v) return '';
  return validator.isURL(v, { protocols: ['https'], require_protocol: true }) ? v : '';
}

// PDF subido por /api/upload-document: /uploads/<uuid>.pdf
function sanitizeDocUrl(value) {
  const v = clean(value, 200);
  return /^\/uploads\/[A-Za-z0-9-]+\.pdf$/.test(v) ? v : '';
}

function itemId(value) {
  const v = typeof value === 'number' ? String(value) : clean(value, 40);
  return v && /^[A-Za-z0-9_-]+$/.test(v) ? v : crypto.randomUUID();
}

function sanitizeDocuments(list, documentLabel) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_DOCUMENTS).map(d => ({
    id: itemId(d && d.id),
    title: clean(d && d.title, 120) || documentLabel,
    url: sanitizeDocUrl(d && d.url)
  })).filter(d => d.url);
}

function sanitizeCertifications(list, sanitizeUploadUrl) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_CERTIFICATIONS).map(c => ({
    id: itemId(c && c.id),
    name: clean(c && c.name, 100),
    logo: sanitizeUploadUrl(c && c.logo)
  })).filter(c => c.name || c.logo);
}

function sanitizeProjects(list, sanitizeUploadUrl) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_PROJECTS).map(p => ({
    id: itemId(p && p.id),
    title: clean(p && p.title, 120),
    image: sanitizeUploadUrl(p && p.image)
  })).filter(p => p.image);
}

// --- Utilidades ---------------------------------------------------------------------------

// Celda CSV segura: comillas dobles y sin fórmulas (=, +, -, @) para que Excel no las ejecute.
function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value);
  // (un teléfono como +504 9999-8888 no es una fórmula: se deja tal cual)
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[0-9][0-9\s().-]*$/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function dbAll(db, sql, params) {
  return new Promise((resolve, reject) => db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows))));
}
function dbGet(db, sql, params) {
  return new Promise((resolve, reject) => db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row))));
}
function dbRun(db, sql, params) {
  return new Promise((resolve, reject) => db.run(sql, params, function (err) { return err ? reject(err) : resolve(this); }));
}

function sellerNameFromCard(cardData) {
  const p = (cardData && cardData.personal) || {};
  return `${p.firstName || ''} ${p.lastName || ''}`.trim();
}

// --- Registro de rutas ---------------------------------------------------------------------

function registerVendedorRoutes(app, deps) {
  const {
    db, t, log, rateLimit, requireAuth, requireRole, apiLimiter, uploadLimiter, csrfProtection,
    handleValidationErrors, multer, UPLOADS_DIR, validateFilePath, JWT_SECRET, APP_URL, QRCode, publicReadLimiter
  } = deps;

  const WEBHOOK_URL = (process.env.CONTACT_WEBHOOK_URL || '').trim();
  const WEBHOOK_TOKEN = (process.env.CONTACT_WEBHOOK_TOKEN || '').trim();
  const WEBHOOK_TIMEOUT_MS = parseInt(process.env.CONTACT_WEBHOOK_TIMEOUT_MS, 10) || 5000;
  const MAX_DOCUMENT_SIZE = parseInt(process.env.MAX_DOCUMENT_SIZE, 10) || 10 * 1024 * 1024; // 10 MB

  let webhookEnabled = false;
  if (WEBHOOK_URL) {
    try {
      const u = new URL(WEBHOOK_URL);
      webhookEnabled = u.protocol === 'https:' || u.protocol === 'http:';
    } catch (e) {
      webhookEnabled = false;
    }
    if (!webhookEnabled) console.warn('[Contactos] CONTACT_WEBHOOK_URL no es una URL http(s) válida; el webhook queda desactivado.');
  }

  // --- Límites de tasa (por IP) ---
  const contactLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: parseInt(process.env.CONTACT_LIMIT_PER_HOUR, 10) || 5,
    message: { error: t('Too many requests from this IP, please try again later.') },
    standardHeaders: true,
    legacyHeaders: false
  });
  const eventLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false
  });

  // --- Búsqueda de la tarjeta por código corto (con caché de 60 s para los eventos) ---
  const SHORT_RE = /^[a-zA-Z0-9]{7}$/;
  const cardCache = new Map();
  async function lookupCard(shortCode, useCache) {
    const hit = cardCache.get(shortCode);
    if (useCache && hit && Date.now() - hit.at < 60 * 1000) return hit.row;
    const row = await dbGet(db, `
      SELECT c.slug, c.short_code, c.user_id, c.data, u.email AS user_email, u.organisation_id,
             o.slug AS org_slug, o.name AS org_name
      FROM cards c
      JOIN users u ON c.user_id = u.id
      LEFT JOIN organisations o ON u.organisation_id = o.id
      WHERE c.short_code = ?`, [shortCode]);
    if (cardCache.size > 500) cardCache.clear();
    cardCache.set(shortCode, { at: Date.now(), row });
    return row || null;
  }

  // ------------------------------------------------------------------------------------------
  // Tarjeta desactivada: lo que se devuelve en lugar de los datos del vendedor
  // ------------------------------------------------------------------------------------------
  async function getOrgPublicInfo(organisationId, fallbackName) {
    const rows = organisationId
      ? await dbAll(db, "SELECT key, value FROM organisation_settings WHERE organisation_id = ? AND key IN ('default_organisation','org_phone','org_email','org_website')", [organisationId])
      : [];
    const s = {};
    rows.forEach(r => { s[r.key] = r.value; });
    return {
      name: s.default_organisation || fallbackName || '',
      phone: s.org_phone || '',
      email: s.org_email || '',
      website: s.org_website || ''
    };
  }

  // Respuesta pública de una tarjeta desactivada: datos mínimos de la organización, sin nombre,
  // teléfono ni correo del vendedor.
  async function sendDisabledCard(res, next, row, cardData) {
    try {
      const u = await dbGet(db, `
        SELECT u.organisation_id, o.slug AS org_slug, o.name AS org_name
        FROM users u LEFT JOIN organisations o ON u.organisation_id = o.id WHERE u.id = ?`, [row.user_id]);
      const org = await getOrgPublicInfo(u && u.organisation_id, u && u.org_name);
      res.json({
        _disabled: true,
        _shortCode: row.short_code,
        _orgSlug: (u && u.org_slug) || undefined,
        personal: { company: org.name },
        theme: cardData.theme || { color: 'indigo' },
        org
      });
    } catch (err) {
      next(err);
    }
  }

  // ------------------------------------------------------------------------------------------
  // Contactos (mejora 1.4)
  // ------------------------------------------------------------------------------------------
  async function sendWebhook(contactId) {
    if (!webhookEnabled) return;
    try {
      const c = await dbGet(db, 'SELECT * FROM contacts WHERE id = ?', [contactId]);
      if (!c) return;
      const orgRow = c.organisation_id ? await dbGet(db, 'SELECT name, slug FROM organisations WHERE id = ?', [c.organisation_id]) : null;
      const payload = {
        event: 'contact.created',
        id: c.id,
        created_at: c.created_at,
        contact: {
          name: c.name,
          company: c.company || '',
          phone: c.phone || '',
          email: c.email || '',
          message: c.message || '',
          consent: c.consent === 1,
          consent_at: c.consent_at || null,
          privacy_version: c.privacy_version || null
        },
        seller: { name: c.seller_name || '', email: c.seller_email || '', slug: c.card_slug },
        organisation: { name: (orgRow && orgRow.name) || '', slug: (orgRow && orgRow.slug) || '' },
        assigned_to_organisation: c.assigned_to_org === 1,
        card_url: c.short_code ? `${APP_URL}/${c.short_code}` : ''
      };
      // El mismo token va en la cabecera (para quien reciba el webhook) y en el cuerpo (para que
      // el script lo valide por su cuenta, p. ej. Windmill).
      if (WEBHOOK_TOKEN) payload.token = WEBHOOK_TOKEN;

      const headers = { 'Content-Type': 'application/json' };
      if (WEBHOOK_TOKEN) headers.Authorization = `Bearer ${WEBHOOK_TOKEN}`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
      let status = 'sent';
      let error = null;
      try {
        const resp = await fetch(WEBHOOK_URL, { method: 'POST', headers, body: JSON.stringify(payload), signal: controller.signal });
        if (!resp.ok) { status = 'error'; error = `HTTP ${resp.status}`; }
      } catch (e) {
        status = 'error';
        error = e && e.name === 'AbortError' ? `Timeout (${WEBHOOK_TIMEOUT_MS} ms)` : String((e && e.message) || e).substring(0, 200);
      } finally {
        clearTimeout(timer);
      }
      await dbRun(db, 'UPDATE contacts SET webhook_status = ?, webhook_error = ? WHERE id = ?', [status, error, contactId]);
      if (status === 'error') log('[Contactos] Webhook falló', { contactId, error });
    } catch (e) {
      console.error('[Contactos] Error enviando webhook:', e.message);
    }
  }

  const contactValidation = [
    param('shortCode').matches(SHORT_RE).withMessage(t('Card not found')),
    body('name').isString().trim().isLength({ min: 1, max: 120 }).withMessage(t('Please enter your name')),
    body('company').optional({ values: 'falsy' }).isString().trim().isLength({ max: 150 }).withMessage(t('Company name too long')),
    body('phone').optional({ values: 'falsy' }).isString().trim().isLength({ max: 40 }).matches(/^[0-9+()\-\s.]+$/).withMessage(t('Please enter a valid phone number')),
    body('email').optional({ values: 'falsy' }).isString().trim().isLength({ max: 200 }).isEmail().withMessage(t('Please enter a valid email address')),
    body('message').optional({ values: 'falsy' }).isString().trim().isLength({ max: 1000 }).withMessage(t('Message too long')),
    body('consent').custom(v => v === true || v === 'true').withMessage(t('You must accept to continue')),
    body().custom(b => {
      if (!(b.phone && String(b.phone).trim()) && !(b.email && String(b.email).trim())) {
        throw new Error(t('Please enter a phone number or an email'));
      }
      return true;
    })
  ];

  // Datos públicos del aviso de privacidad (vienen de variables de entorno; vacíos si no se definieron).
  app.get('/api/privacy-info', publicReadLimiter, (req, res) => {
    res.json({
      contactEmail: clean(process.env.PRIVACY_CONTACT_EMAIL, 200),
      address: clean(process.env.PRIVACY_ADDRESS, 300),
      updated: clean(process.env.PRIVACY_UPDATED, 60),
      version: PRIVACY_VERSION
    });
  });

  app.post('/api/cards/short/:shortCode/contact', contactLimiter, csrfProtection, contactValidation, handleValidationErrors, async (req, res, next) => {
    try {
      // Honeypot: un campo oculto que una persona no llena. Respondemos "ok" sin guardar nada.
      if (req.body.website_url) return res.status(201).json({ success: true });

      const card = await lookupCard(req.params.shortCode, false);
      if (!card) return res.status(404).json({ error: t('Card not found') });
      let cardData = {};
      try { cardData = JSON.parse(card.data); } catch (e) { cardData = {}; }
      const disabled = cardData.disabled === true;

      const id = crypto.randomUUID();
      const sellerName = sellerNameFromCard(cardData);
      const sellerEmail = clean(cardData.contact && cardData.contact.email, 200) || card.user_email;
      await dbRun(db, `
        INSERT INTO contacts (id, card_slug, short_code, user_id, organisation_id, seller_name, seller_email, assigned_to_org,
                              name, company, phone, email, message, consent, consent_at, privacy_version, webhook_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP, ?, ?)`, [
        id, card.slug, card.short_code, card.user_id, card.organisation_id, sellerName, sellerEmail, disabled ? 1 : 0,
        clean(req.body.name, 120), clean(req.body.company, 150), clean(req.body.phone, 40), clean(req.body.email, 200),
        clean(req.body.message, 1000), PRIVACY_VERSION, webhookEnabled ? 'pending' : 'disabled'
      ]);
      await recordEvent(card, 'contact_form', null);

      // Responde de inmediato; el webhook corre aparte y deja su resultado en la tabla.
      res.status(201).json({ success: true });
      sendWebhook(id);
    } catch (err) {
      next(err);
    }
  });

  // Lista de contactos: el admin (owner) ve todos los de la organización; cada usuario, los suyos.
  // Los contactos de tarjetas desactivadas quedan asignados a la organización (solo el admin los ve).
  function contactScope(req) {
    if (req.user.role === 'owner' && req.user.organisationId) {
      return { where: 'organisation_id = ?', params: [req.user.organisationId] };
    }
    return { where: 'user_id = ? AND assigned_to_org = 0', params: [req.user.id] };
  }

  app.get('/api/contacts', requireAuth, apiLimiter, [
    query('limit').optional().isInt({ min: 1, max: 500 }).toInt(),
    query('offset').optional().isInt({ min: 0 }).toInt()
  ], handleValidationErrors, async (req, res, next) => {
    try {
      if (!req.user.id) return res.status(401).json({ error: t('Unauthorized') });
      const scope = contactScope(req);
      const limit = req.query.limit || 200;
      const offset = req.query.offset || 0;
      const rows = await dbAll(db, `SELECT * FROM contacts WHERE ${scope.where} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [...scope.params, limit, offset]);
      const total = await dbGet(db, `SELECT COUNT(*) AS n FROM contacts WHERE ${scope.where}`, scope.params);
      res.json({ total: total.n, contacts: rows.map(r => ({ ...r, consent: r.consent === 1, assigned_to_org: r.assigned_to_org === 1 })) });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/contacts/export.csv', requireAuth, apiLimiter, async (req, res, next) => {
    try {
      if (!req.user.id) return res.status(401).json({ error: t('Unauthorized') });
      const scope = contactScope(req);
      const rows = await dbAll(db, `SELECT * FROM contacts WHERE ${scope.where} ORDER BY created_at DESC`, scope.params);
      const header = ['fecha_utc', 'nombre', 'empresa', 'telefono', 'correo', 'mensaje', 'vendedor', 'correo_vendedor', 'tarjeta', 'asignado_a_organizacion', 'consentimiento', 'fecha_consentimiento_utc', 'version_aviso', 'webhook', 'error_webhook'];
      const lines = [header.map(csvCell).join(',')];
      rows.forEach(r => {
        lines.push([
          r.created_at, r.name, r.company, r.phone, r.email, r.message, r.seller_name, r.seller_email, r.card_slug,
          r.assigned_to_org ? 'si' : 'no', r.consent ? 'si' : 'no', r.consent_at, r.privacy_version, r.webhook_status, r.webhook_error
        ].map(csvCell).join(','));
      });
      res.set({
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="contactos-${new Date().toISOString().slice(0, 10)}.csv"`,
        'Cache-Control': 'no-store'
      });
      res.send('﻿' + lines.join('\r\n') + '\r\n');
    } catch (err) {
      next(err);
    }
  });

  // Reintentar el webhook de un contacto (solo admin)
  app.post('/api/contacts/:id/resend', requireAuth, requireRole('owner'), apiLimiter, csrfProtection, [
    param('id').isUUID().withMessage(t('Invalid identifier'))
  ], handleValidationErrors, async (req, res, next) => {
    try {
      if (!webhookEnabled) return res.status(400).json({ error: t('The webhook is not configured') });
      const c = await dbGet(db, 'SELECT id FROM contacts WHERE id = ? AND organisation_id = ?', [req.params.id, req.user.organisationId]);
      if (!c) return res.status(404).json({ error: t('Not found') });
      await dbRun(db, "UPDATE contacts SET webhook_status = 'pending', webhook_error = NULL WHERE id = ?", [c.id]);
      await sendWebhook(c.id);
      const after = await dbGet(db, 'SELECT webhook_status, webhook_error FROM contacts WHERE id = ?', [c.id]);
      res.json({ success: true, ...after });
    } catch (err) {
      next(err);
    }
  });

  // ------------------------------------------------------------------------------------------
  // Estadísticas (mejora 2)
  // ------------------------------------------------------------------------------------------
  function visitorHash(req) {
    const day = new Date().toISOString().slice(0, 10);
    // Hash diario truncado: no se guarda la IP y no sirve para seguir a nadie de un día a otro.
    return crypto.createHmac('sha256', JWT_SECRET)
      .update(`${day}|${req.ip}|${req.headers['user-agent'] || ''}`)
      .digest('hex').slice(0, 16);
  }

  async function recordEvent(card, type, hash) {
    if (type === 'view' && hash) {
      const dup = await dbGet(db,
        "SELECT 1 FROM card_events WHERE short_code = ? AND event_type = 'view' AND visitor_hash = ? AND created_at >= datetime('now', '-1 day') LIMIT 1",
        [card.short_code, hash]);
      if (dup) return;
    }
    await dbRun(db,
      'INSERT INTO card_events (card_slug, short_code, user_id, organisation_id, event_type, visitor_hash) VALUES (?, ?, ?, ?, ?, ?)',
      [card.slug, card.short_code, card.user_id, card.organisation_id, type, hash]);
  }

  // ¿La petición viene de alguien con sesión de la misma organización (dueño o compañeros)? No se cuenta.
  function isInternalVisit(req, card) {
    const token = req.cookies && req.cookies.authToken;
    if (!token) return false;
    try {
      const d = jwt.verify(token, JWT_SECRET);
      if (d.user_id && (d.user_id === card.user_id || (d.organisation_id && d.organisation_id === card.organisation_id))) return true;
    } catch (e) { /* token inválido: se trata como visitante */ }
    return false;
  }

  app.post('/api/cards/short/:shortCode/event', eventLimiter, [
    param('shortCode').matches(SHORT_RE),
    body('type').isString().isIn(CLIENT_EVENT_TYPES)
  ], async (req, res) => {
    // Nunca estorba a la tarjeta: siempre 204, falle o no el registro.
    try {
      if (!validationResult(req).isEmpty()) return res.status(204).end();
      if (BOT_UA.test(req.headers['user-agent'] || '')) return res.status(204).end();
      const card = await lookupCard(req.params.shortCode, true);
      if (!card || isInternalVisit(req, card)) return res.status(204).end();
      await recordEvent(card, req.body.type, visitorHash(req));
    } catch (err) {
      console.error('[Eventos] Error registrando evento:', err.message);
    }
    res.status(204).end();
  });

  app.get('/api/stats', requireAuth, apiLimiter, [
    query('days').optional().isInt().toInt()
  ], handleValidationErrors, async (req, res, next) => {
    try {
      if (!req.user.id) return res.status(401).json({ error: t('Unauthorized') });
      const days = STATS_PERIODS.includes(req.query.days) ? req.query.days : 30;
      const isOwner = req.user.role === 'owner' && req.user.organisationId;
      const scopeSql = isOwner ? 'organisation_id = ?' : 'user_id = ?';
      const scopeParam = isOwner ? req.user.organisationId : req.user.id;

      const rows = await dbAll(db, `
        SELECT user_id, card_slug, short_code, event_type, COUNT(*) AS n
        FROM card_events
        WHERE ${scopeSql} AND created_at >= datetime('now', ?)
        GROUP BY user_id, card_slug, short_code, event_type`, [scopeParam, `-${days} days`]);

      // Nombres: tarjetas y usuarios que aún existen (los eliminados quedan como "usuario eliminado").
      const cardRows = await dbAll(db, isOwner
        ? 'SELECT c.slug, c.short_code, c.user_id, c.data, u.email AS user_email FROM cards c JOIN users u ON c.user_id = u.id WHERE u.organisation_id = ?'
        : 'SELECT c.slug, c.short_code, c.user_id, c.data, u.email AS user_email FROM cards c JOIN users u ON c.user_id = u.id WHERE u.id = ?',
      [scopeParam]);
      const known = new Map();
      cardRows.forEach(c => {
        let name = '';
        try { name = sellerNameFromCard(JSON.parse(c.data)); } catch (e) { /* sin nombre */ }
        known.set(`${c.user_id}|${c.slug}`, { name, email: c.user_email });
      });
      const userEmails = new Map();
      cardRows.forEach(c => userEmails.set(c.user_id, c.user_email));

      const totals = {};
      const cards = new Map();
      const sellers = new Map();
      const bump = (map, key, init, type, n) => {
        if (!map.has(key)) map.set(key, { ...init, counts: {} });
        const o = map.get(key);
        o.counts[type] = (o.counts[type] || 0) + n;
      };
      rows.forEach(r => {
        totals[r.event_type] = (totals[r.event_type] || 0) + r.n;
        const info = known.get(`${r.user_id}|${r.card_slug}`);
        bump(cards, `${r.user_id}|${r.card_slug}`, {
          slug: r.card_slug, short_code: r.short_code, user_id: r.user_id,
          name: info ? info.name : '', email: info ? info.email : '', deleted: !info
        }, r.event_type, r.n);
        bump(sellers, r.user_id || '', {
          user_id: r.user_id, email: userEmails.get(r.user_id) || '', deleted: !userEmails.has(r.user_id),
          name: info ? info.name : ''
        }, r.event_type, r.n);
      });
      res.json({ days, types: ALL_EVENT_TYPES, totals, cards: [...cards.values()], sellers: [...sellers.values()], scope: isOwner ? 'organisation' : 'user' });
    } catch (err) {
      next(err);
    }
  });

  // ------------------------------------------------------------------------------------------
  // QR como imagen PNG (firma de correo y fondo de Teams: necesitan una URL de imagen, no un data URL)
  // ------------------------------------------------------------------------------------------
  app.get('/api/qr-image/:code.png', publicReadLimiter, [
    param('code').matches(SHORT_RE).withMessage(t('Invalid identifier')),
    query('size').optional().isInt({ min: 100, max: 800 }).toInt()
  ], handleValidationErrors, async (req, res, next) => {
    try {
      const png = await QRCode.toBuffer(`${APP_URL}/${req.params.code}`, {
        errorCorrectionLevel: 'M', type: 'png', width: req.query.size || 300, margin: 1
      });
      res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
      res.send(png);
    } catch (err) {
      next(err);
    }
  });

  // ------------------------------------------------------------------------------------------
  // Subida de PDF (documentos de la tarjeta)
  // ------------------------------------------------------------------------------------------
  const docStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOADS_DIR),
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + '.pdf')
  });
  const uploadDoc = multer({
    storage: docStorage,
    limits: { fileSize: MAX_DOCUMENT_SIZE },
    fileFilter: (req, file, cb) => {
      if (path.extname(file.originalname).toLowerCase() !== '.pdf') return cb(new Error('Invalid file extension'));
      cb(null, true);
    }
  });

  app.post('/api/upload-document', requireAuth, uploadLimiter, csrfProtection, (req, res, next) => {
    uploadDoc.single('file')(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: t('The PDF is too large (maximum {mb} MB)', { mb: Math.round(MAX_DOCUMENT_SIZE / 1024 / 1024) }) });
        }
        return res.status(400).json({ error: t('Invalid file type. Only PDF files are allowed.') });
      }
      next();
    });
  }, async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: t('No file uploaded') });
      // Se valida el contenido real del archivo, no solo la extensión (igual que con las imágenes)
      const { fileTypeFromFile } = await import('file-type');
      const type = await fileTypeFromFile(req.file.path);
      if (!type || type.mime !== 'application/pdf') {
        try { await fs.promises.unlink(validateFilePath(req.file.path)); } catch (e) { log('No se pudo borrar el archivo inválido:', e.message); }
        return res.status(400).json({ error: t('Invalid file type. Only PDF files are allowed.') });
      }
      res.json({ url: `/uploads/${req.file.filename}`, size: req.file.size, maxBytes: MAX_DOCUMENT_SIZE });
    } catch (err) {
      if (req.file && req.file.path) {
        try { await fs.promises.unlink(validateFilePath(req.file.path)); } catch (e) { /* ya no existe */ }
      }
      next(err);
    }
  });

  return { sendDisabledCard, lookupCard };
}

module.exports = {
  registerVendedorRoutes,
  sanitizeHttpsUrl,
  sanitizeDocuments,
  sanitizeCertifications,
  sanitizeProjects,
  CLIENT_EVENT_TYPES,
  ALL_EVENT_TYPES
};
