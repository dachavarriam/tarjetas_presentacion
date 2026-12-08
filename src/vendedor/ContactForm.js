import React, { useState, useEffect } from 'react';
import { UserPlus, Check, Phone, Mail, Globe, RefreshCw } from 'lucide-react';
import { fetchCsrf } from './api';
import { inputClass } from './ui';

const { t } = require('../i18n');

// Formulario público "Déjame tus datos". Guarda el contacto en el servidor (que lo manda al webhook
// si está configurado). `shortCode` identifica la tarjeta; si la tarjeta está desactivada el
// servidor lo asigna a la organización.
export function ContactForm({ shortCode, buttonColor, title, preview = false }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', company: '', phone: '', email: '', message: '', consent: false, website_url: '' });
  const [status, setStatus] = useState('idle'); // idle | sending | done
  const [error, setError] = useState('');

  if (!shortCode && !preview) return null;

  const set = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;
    setError('');
    if (!form.name.trim()) return setError(t('Please enter your name'));
    if (!form.phone.trim() && !form.email.trim()) return setError(t('Please enter a phone number or an email'));
    if (!form.consent) return setError(t('You must accept to continue'));
    setStatus('sending');
    try {
      const csrfToken = await fetchCsrf();
      const res = await fetch(`/api/cards/short/${encodeURIComponent(shortCode)}/contact`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify(form)
      });
      if (res.ok) {
        setStatus('done');
        return;
      }
      const body = await res.json().catch(() => ({}));
      setError(body.error || t('Could not send your details. Please try again.'));
      setStatus('idle');
    } catch (err) {
      setError(t('Could not send your details. Please try again.'));
      setStatus('idle');
    }
  };

  const btnStyle = buttonColor ? { backgroundColor: buttonColor } : undefined;

  if (status === 'done') {
    return (
      <div className="mb-8 rounded-card border border-border dark:border-border-dark bg-surface/60 dark:bg-card-dark/60 p-4 text-center">
        <Check className="w-6 h-6 mx-auto mb-2 text-success dark:text-success-dark" />
        <p className="font-semibold text-text-primary dark:text-text-primary-dark">{t('Thank you! We will contact you soon.')}</p>
      </div>
    );
  }

  return (
    <div className="mb-8">
      {!open && (
        <button
          type="button"
          onClick={() => { if (!preview) setOpen(true); }}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-full font-semibold bg-surface dark:bg-surface-dark text-text-primary dark:text-text-primary-dark border border-border dark:border-border-dark hover:opacity-90 transition-colors active:scale-[0.98]"
        >
          <UserPlus className="w-5 h-5" />{title || t('Leave me your details')}
        </button>
      )}
      {open && (
        <form onSubmit={submit} className="space-y-3 rounded-card border border-border dark:border-border-dark bg-surface/60 dark:bg-card-dark/60 p-4 text-left relative" noValidate>
          <h3 className="font-bold text-text-primary dark:text-text-primary-dark">{title || t('Leave me your details')}</h3>
          <input className={inputClass} placeholder={t('Your name') + ' *'} value={form.name} onChange={set('name')} maxLength={120} autoComplete="name" />
          <input className={inputClass} placeholder={t('Company')} value={form.company} onChange={set('company')} maxLength={150} autoComplete="organization" />
          <input className={inputClass} placeholder={t('Phone')} type="tel" value={form.phone} onChange={set('phone')} maxLength={40} autoComplete="tel" />
          <input className={inputClass} placeholder={t('Email')} type="email" value={form.email} onChange={set('email')} maxLength={200} autoComplete="email" />
          <textarea className={inputClass} rows={3} placeholder={t('What are you interested in?')} value={form.message} onChange={set('message')} maxLength={1000} />
          {/* Trampa para bots: una persona no ve ni llena este campo */}
          <div style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }} aria-hidden="true">
            <label>Website<input type="text" tabIndex={-1} autoComplete="off" value={form.website_url} onChange={set('website_url')} /></label>
          </div>
          <label className="flex items-start gap-2 text-xs text-text-secondary dark:text-text-secondary-dark">
            <input type="checkbox" className="mt-0.5" checked={form.consent} onChange={set('consent')} />
            <span>{t('I authorise TAS to store my details and contact me about electronic security products and services')}</span>
          </label>
          <p className="text-xs text-text-muted dark:text-text-muted-dark">
            {t('Your details will only be used so TAS can contact you about your request. They are not sold or shared for third-party advertising. More information in our {link}.', { link: '\u0001' })
              .split('\u0001')
              .reduce((acc, part, i) => i === 0 ? [part] : [...acc, (
                <a key="aviso" href="/privacidad" target="_blank" rel="noopener noreferrer" className="underline text-action dark:text-action-dark">{t('Privacy notice')}</a>
              ), part], [])}
          </p>
          {error && <p className="text-sm text-error dark:text-error-text-dark" role="alert">{error}</p>}
          <button
            type="submit"
            disabled={status === 'sending'}
            style={btnStyle}
            className={`w-full flex items-center justify-center gap-2 py-3 rounded-full font-bold text-white shadow-lg disabled:opacity-60 ${buttonColor ? '' : 'bg-action dark:bg-action-dark'}`}
          >
            {status === 'sending' ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}{t('Send')}
          </button>
        </form>
      )}
    </div>
  );
}

const orgLinkClass =
  'flex items-center justify-center gap-2 py-3.5 rounded-full font-semibold bg-surface dark:bg-surface-dark text-text-primary dark:text-text-primary-dark border border-border dark:border-border-dark';

// Página pública de una tarjeta desactivada (vendedor que ya no está): datos de la organización
// y el formulario, cuyos contactos se asignan a la organización.
export function DisabledCard({ data, footer }) {
  const org = data.org || {};
  useEffect(() => { document.title = t('Contact no longer available'); }, []);
  return (
    <div className="flex flex-col h-full bg-card dark:bg-card-dark px-6 py-12 text-center">
      <h1 className="text-2xl font-bold text-text-primary dark:text-text-primary-dark mb-2">{t('This contact is no longer available')}</h1>
      <p className="text-text-secondary dark:text-text-muted-dark mb-8">
        {org.name ? t('Please contact {organisation}', { organisation: org.name }) : t('Please contact the organisation')}
      </p>
      <div className="flex flex-col gap-3 mb-8">
        {org.phone && <a href={`tel:${org.phone}`} className={orgLinkClass}><Phone className="w-5 h-5" />{org.phone}</a>}
        {org.email && <a href={`mailto:${org.email}`} className={orgLinkClass}><Mail className="w-5 h-5" />{org.email}</a>}
        {org.website && /^https?:\/\//i.test(org.website) && (
          <a href={org.website} target="_blank" rel="noreferrer" className={orgLinkClass}>
            <Globe className="w-5 h-5" />{org.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
          </a>
        )}
      </div>
      <ContactForm shortCode={data._shortCode} title={t('Leave your details and we will contact you')} />
      <div className="mt-auto pt-4">{footer}</div>
    </div>
  );
}
