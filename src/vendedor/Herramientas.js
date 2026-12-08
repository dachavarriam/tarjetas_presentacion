import React, { useState, useRef } from 'react';
import DOMPurify from 'dompurify';
import { Copy, Check, Download, Calendar, Nfc } from 'lucide-react';
import { smallInputClass, btnPrimary, btnSecondary, sectionTitle, hint } from './ui';

const { t } = require('../i18n');

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const absolute = (url) => (url && url.startsWith('/') ? `${window.location.origin}${url}` : url || '');
const fullName = (data) => `${data.personal?.firstName || ''} ${data.personal?.lastName || ''}`.trim();
const isHttps = (v) => /^https:\/\/[^\s/$.?#][^\s]*$/i.test(v || '');

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
}

function CopyButton({ getText, label, className = btnSecondary, disabled }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      className={`${className} inline-flex items-center gap-2`}
      onClick={async () => {
        if (await copyText(getText())) {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        }
      }}
    >
      {done ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}{done ? t('Copied') : label}
    </button>
  );
}

function Switch({ checked, onChange, label, description }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex-1">
        <div className={sectionTitle}>{label}</div>
        {description && <p className={`${hint} mt-1`}>{description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${checked ? 'bg-action dark:bg-action-dark' : 'bg-border dark:bg-surface-dark'}`}
      >
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
    </div>
  );
}

// --- Firma de correo ------------------------------------------------------------------------

export function buildSignatureHtml(data, accent) {
  const code = data._shortCode;
  const cardUrl = `${window.location.origin}/${code}`;
  const qr = `${window.location.origin}/api/qr-image/${code}.png?size=240`;
  const avatar = absolute(data.images?.avatar);
  const name = esc(fullName(data));
  const title = esc(data.personal?.title);
  const company = esc(data.personal?.company);
  const phone = esc(data.contact?.phone);
  const email = esc(data.contact?.email);
  const color = /^#[0-9a-fA-F]{6}$/.test(accent || '') ? accent : '#C33E34';

  const lines = [];
  lines.push(`<strong style="font-size:15px;color:#111111;">${name}</strong>`);
  if (title || company) lines.push(`<span style="color:${color};font-weight:bold;">${[title, company].filter(Boolean).join(' | ')}</span>`);
  if (phone) lines.push(`<a href="tel:${phone}" style="color:#333333;text-decoration:none;">${phone}</a>`);
  if (email) lines.push(`<a href="mailto:${email}" style="color:#333333;text-decoration:none;">${email}</a>`);
  lines.push(`<a href="${esc(cardUrl)}" style="color:${color};text-decoration:none;">${esc(cardUrl.replace(/^https?:\/\//, ''))}</a>`);

  return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#333333;"><tr>`
    + (avatar ? `<td valign="top" style="padding-right:14px;"><img src="${esc(avatar)}" width="72" height="72" alt="${name}" style="border-radius:50%;display:block;object-fit:cover;"></td>` : '')
    + `<td valign="top" style="padding-right:14px;${avatar ? `border-left:3px solid ${color};padding-left:14px;` : ''}">${lines.join('<br>')}</td>`
    + `<td valign="top"><a href="${esc(cardUrl)}"><img src="${esc(qr)}" width="80" height="80" alt="QR" style="display:block;"></a></td>`
    + `</tr></table>`;
}

function SignatureTool({ data, accent }) {
  const ready = !!data._shortCode;
  const html = ready ? buildSignatureHtml(data, accent) : '';
  const previewRef = useRef(null);

  // Copia como HTML enriquecido (para pegar en la firma de Gmail/Outlook) con texto plano de respaldo
  const copyRich = async () => {
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([new window.ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([previewRef.current ? previewRef.current.innerText : ''], { type: 'text/plain' })
        })]);
        return true;
      }
    } catch (e) { /* cae al respaldo */ }
    return false;
  };

  const [done, setDone] = useState(false);
  return (
    <section className="space-y-3">
      <h3 className={sectionTitle}>{t('Email signature')}</h3>
      {!ready ? <p className={hint}>{t('Save the card first to get its link and QR.')}</p> : (
        <>
          <div
            ref={previewRef}
            className="p-4 rounded-input bg-white border border-border dark:border-border-dark overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html, { ADD_ATTR: ['target'] }) }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`${btnPrimary} inline-flex items-center gap-2`}
              onClick={async () => {
                const ok = (await copyRich()) || (await copyText(html));
                if (ok) { setDone(true); setTimeout(() => setDone(false), 2000); }
              }}
            >
              {done ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{done ? t('Copied') : t('Copy signature')}
            </button>
            <CopyButton getText={() => html} label={t('Copy HTML code')} />
          </div>
          <p className={hint}>{t('Paste it in Gmail (Settings > See all settings > Signature) or Outlook (Settings > Mail > Compose and reply). The QR is served from this site, so it must be reachable from the internet.')}</p>
        </>
      )}
    </section>
  );
}

// --- Fondo de Teams / Meet (1920x1080, en el navegador) ----------------------------------------

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderBackground(data, accent) {
  const W = 1920;
  const H = 1080;
  const color = /^#[0-9a-fA-F]{6}$/.test(accent || '') ? accent : '#C33E34';
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, 28);
  ctx.fillRect(0, H - 28, W, 28);

  const font = 'Arial, Helvetica, sans-serif';
  const leftX = 110;
  let y = 330;

  const avatar = data.images?.avatar ? await loadImage(absolute(data.images.avatar)) : null;
  if (avatar) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(leftX + 110, 190, 110, 0, Math.PI * 2);
    ctx.clip();
    const s = Math.min(avatar.width, avatar.height);
    ctx.drawImage(avatar, (avatar.width - s) / 2, (avatar.height - s) / 2, s, s, leftX, 80, 220, 220);
    ctx.restore();
    y = 410;
  }

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#111111';
  ctx.font = `bold 84px ${font}`;
  ctx.fillText(fullName(data) || t('Your name'), leftX, y, 760);
  y += 70;
  ctx.fillStyle = color;
  ctx.font = `bold 44px ${font}`;
  if (data.personal?.title) { ctx.fillText(data.personal.title, leftX, y, 760); y += 62; }
  ctx.fillStyle = '#444444';
  ctx.font = `38px ${font}`;
  if (data.personal?.company) { ctx.fillText(data.personal.company, leftX, y, 760); y += 62; }
  ctx.font = `32px ${font}`;
  if (data.contact?.phone) { ctx.fillText(data.contact.phone, leftX, y + 20, 760); y += 52; }
  if (data.contact?.email) { ctx.fillText(data.contact.email, leftX, y + 20, 760); y += 52; }

  // QR a la derecha (el centro queda libre para la persona)
  const qr = data._shortCode ? await loadImage(`/api/qr-image/${data._shortCode}.png?size=500`) : null;
  const qrSize = 400;
  const qx = W - 110 - qrSize - 40;
  const qy = 250;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#dddddd';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(qx - 20, qy - 20, qrSize + 40, qrSize + 120, 24) : ctx.rect(qx - 20, qy - 20, qrSize + 40, qrSize + 120);
  ctx.fill();
  ctx.stroke();
  if (qr) ctx.drawImage(qr, qx, qy, qrSize, qrSize);
  ctx.fillStyle = '#333333';
  ctx.font = `bold 30px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText(t('Scan to see my card'), qx + qrSize / 2, qy + qrSize + 56, qrSize);
  ctx.textAlign = 'left';

  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

function BackgroundTool({ data, accent }) {
  const [busy, setBusy] = useState(false);
  const ready = !!data._shortCode;
  const download = async () => {
    setBusy(true);
    try {
      const blob = await renderBackground(data, accent);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fondo-teams-${(data._shortCode || 'tarjeta')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3">
      <h3 className={sectionTitle}>{t('Teams / Meet background')}</h3>
      <p className={hint}>{t('A 1920x1080 image with your name, role and QR. Upload it as a custom background in Teams or Meet.')}</p>
      <button type="button" disabled={!ready || busy} onClick={download} className={`${btnPrimary} inline-flex items-center gap-2`}>
        <Download className="w-4 h-4" />{t('Download background')}
      </button>
      {!ready && <p className={hint}>{t('Save the card first to get its link and QR.')}</p>}
    </section>
  );
}

// --- Enlace NFC ---------------------------------------------------------------------------------

function NfcTool({ data }) {
  const ready = !!data._shortCode;
  const link = ready ? `${window.location.origin}/${data._shortCode}` : '';
  return (
    <section className="space-y-3">
      <h3 className={`${sectionTitle} flex items-center gap-2`}><Nfc className="w-4 h-4" />{t('NFC link')}</h3>
      {!ready ? <p className={hint}>{t('Save the card first to get its link and QR.')}</p> : (
        <>
          <input readOnly value={link} className={`${smallInputClass} font-mono`} onFocus={e => e.target.select()} />
          <CopyButton getText={() => link} label={t('Copy NFC link')} />
          <p className={hint}>{t('Write this link on an NTAG213/215 sticker or card with the NFC Tools app (iPhone: Write > Add a record > URL > Write). Details in docs/nfc.md.')}</p>
        </>
      )}
    </section>
  );
}

// --- Pestaña "Ventas" del editor -------------------------------------------------------------------

export function SalesEditor({ data, setData, isOwner, accent }) {
  const urlValue = data.scheduleUrl || '';
  const badUrl = urlValue && !isHttps(urlValue);
  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h3 className={`${sectionTitle} flex items-center gap-2`}><Calendar className="w-4 h-4" />{t('Schedule a visit')}</h3>
        <input
          type="url"
          className={smallInputClass}
          placeholder="https://calendly.com/..."
          value={urlValue}
          maxLength={500}
          onChange={e => setData(prev => ({ ...prev, scheduleUrl: e.target.value }))}
        />
        <p className={badUrl ? 'text-xs text-error dark:text-error-text-dark' : hint}>
          {badUrl ? t('The scheduling link must be a valid https:// URL') : t('Link to your calendar (Calendly, Google Calendar, Cal.com...). It shows as a highlighted button on your card.')}
        </p>
      </section>

      <NfcTool data={data} />
      <SignatureTool data={data} accent={accent} />
      <BackgroundTool data={data} accent={accent} />

      {isOwner && (
        <section className="space-y-3 pt-4 border-t border-border dark:border-border-dark">
          <Switch
            checked={data.disabled === true}
            onChange={(v) => setData(prev => ({ ...prev, disabled: v }))}
            label={t('Deactivate this card')}
            description={t('For a salesperson who has left: the public page shows "This contact is no longer available" with the organisation details, and new contacts go to the organisation. Their saved contacts and statistics are kept.')}
          />
        </section>
      )}
    </div>
  );
}
