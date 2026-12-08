import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Download, RefreshCw } from 'lucide-react';
import { downloadUrl, fetchCsrf } from './api';
import { btnPrimary, btnSecondary } from './ui';

const { t, LOCALE } = require('../i18n');

function Shell({ title, subtitle, onBack, actions, children }) {
  return (
    <div className="min-h-screen bg-main dark:bg-main-dark bg-main-texture flex flex-col">
      <div className="w-full bg-card dark:bg-card-dark border-b border-border dark:border-border-dark">
        <div className="p-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-2 hover:bg-surface dark:hover:bg-surface-dark rounded-full text-text-muted dark:text-text-muted-dark" aria-label={t('Back')}>
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-text-primary dark:text-text-primary-dark">{title}</h1>
              {subtitle && <p className="text-sm text-text-secondary dark:text-text-muted-dark">{subtitle}</p>}
            </div>
          </div>
          <div className="flex gap-2">{actions}</div>
        </div>
      </div>
      <div className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-6">{children}</div>
    </div>
  );
}

const panel = 'bg-card dark:bg-card-dark rounded-input shadow-sm border border-border dark:border-border-dark overflow-hidden';
const th = 'px-4 py-2 text-left text-xs uppercase tracking-wider text-text-muted dark:text-text-muted-dark font-semibold';
const td = 'px-4 py-3 text-sm text-text-primary dark:text-text-primary-dark align-top';

const formatDate = (utc) => {
  if (!utc) return '';
  const d = new Date(`${String(utc).replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? utc : d.toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });
};

// --- Contactos -----------------------------------------------------------------------------------

export function ContactsView({ onBack, isOwner, showAlert }) {
  const [state, setState] = useState({ loading: true, total: 0, contacts: [], error: '' });

  const load = useCallback(async () => {
    setState(s => ({ ...s, loading: true, error: '' }));
    try {
      const res = await fetch('/api/contacts?limit=500', { credentials: 'include' });
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.json();
      setState({ loading: false, total: body.total, contacts: body.contacts, error: '' });
    } catch (e) {
      setState({ loading: false, total: 0, contacts: [], error: t('Could not load the data') });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const resend = async (id) => {
    try {
      const csrfToken = await fetchCsrf();
      const res = await fetch(`/api/contacts/${id}/resend`, { method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': csrfToken } });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || String(res.status));
      if (showAlert) showAlert(body.webhook_status === 'sent' ? t('Sent') : t('The webhook failed again: {error}', { error: body.webhook_error || '' }), body.webhook_status === 'sent' ? 'success' : 'error');
      load();
    } catch (e) {
      if (showAlert) showAlert(e.message, 'error');
    }
  };

  const statusLabel = { sent: t('Sent'), error: t('Failed'), pending: t('Pending'), disabled: t('Not configured') };
  const statusClass = { sent: 'text-green-600 dark:text-green-400', error: 'text-red-600 dark:text-red-400', pending: 'text-amber-600', disabled: 'text-text-muted dark:text-text-muted-dark' };

  return (
    <Shell
      title={t('Contacts')}
      subtitle={isOwner ? t('Contacts captured by all the cards of your organisation') : t('Contacts captured by your card')}
      onBack={onBack}
      actions={(
        <>
          <button className={`${btnSecondary} inline-flex items-center gap-2`} onClick={load}><RefreshCw className="w-4 h-4" />{t('Refresh')}</button>
          <button className={`${btnPrimary} inline-flex items-center gap-2`} onClick={() => downloadUrl('/api/contacts/export.csv')}><Download className="w-4 h-4" />{t('Export CSV')}</button>
        </>
      )}
    >
      {state.loading ? (
        <div className="text-center py-12 text-text-secondary dark:text-text-muted-dark">{t('Loading...')}</div>
      ) : state.error ? (
        <div className="text-center py-12 text-red-600">{state.error}</div>
      ) : state.contacts.length === 0 ? (
        <div className={`${panel} p-10 text-center text-text-muted dark:text-text-muted-dark`}>{t('No contacts yet.')}</div>
      ) : (
        <div className={`${panel} overflow-x-auto`}>
          <table className="min-w-full divide-y divide-border dark:divide-border-dark">
            <thead className="bg-surface dark:bg-surface-dark/50">
              <tr>
                <th className={th}>{t('Date')}</th>
                <th className={th}>{t('Name')}</th>
                <th className={th}>{t('Contact')}</th>
                <th className={th}>{t('Interest')}</th>
                <th className={th}>{t('Salesperson')}</th>
                {isOwner && <th className={th}>{t('Webhook')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border dark:divide-border-dark">
              {state.contacts.map(c => (
                <tr key={c.id}>
                  <td className={`${td} whitespace-nowrap`}>{formatDate(c.created_at)}</td>
                  <td className={td}>
                    <div className="font-semibold">{c.name}</div>
                    {c.company && <div className="text-text-muted dark:text-text-muted-dark">{c.company}</div>}
                  </td>
                  <td className={td}>
                    {c.phone && <div><a className="underline" href={`tel:${c.phone}`}>{c.phone}</a></div>}
                    {c.email && <div><a className="underline" href={`mailto:${c.email}`}>{c.email}</a></div>}
                  </td>
                  <td className={`${td} max-w-xs whitespace-pre-wrap break-words`}>{c.message}</td>
                  <td className={td}>
                    {c.seller_name || c.card_slug}
                    {c.assigned_to_org && <div className="text-xs text-amber-600">{t('Assigned to the organisation')}</div>}
                  </td>
                  {isOwner && (
                    <td className={td}>
                      <span className={`font-semibold ${statusClass[c.webhook_status] || ''}`}>{statusLabel[c.webhook_status] || c.webhook_status}</span>
                      {c.webhook_error && <div className="text-xs text-text-muted dark:text-text-muted-dark break-all">{c.webhook_error}</div>}
                      {c.webhook_status === 'error' && <button className="mt-1 text-xs underline" onClick={() => resend(c.id)}>{t('Retry')}</button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {state.total > state.contacts.length && (
            <div className="p-3 text-xs text-text-muted dark:text-text-muted-dark">{t('Showing the latest {shown} of {total}. Export the CSV to get them all.', { shown: state.contacts.length, total: state.total })}</div>
          )}
        </div>
      )}
    </Shell>
  );
}

// --- Estadísticas --------------------------------------------------------------------------------

const EVENT_LABELS = () => ({
  view: t('Visits'),
  save_contact: t('Saved contact'),
  whatsapp: t('WhatsApp'),
  call: t('Calls'),
  email: t('Emails'),
  link: t('Links'),
  contact_form: t('Forms'),
  schedule: t('Schedule'),
  qr: t('QR'),
  share: t('Shares')
});

export function StatsView({ onBack, isOwner }) {
  const [days, setDays] = useState(30);
  const [state, setState] = useState({ loading: true, stats: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    setState(s => ({ ...s, loading: true, error: '' }));
    fetch(`/api/stats?days=${days}`, { credentials: 'include' })
      .then(res => { if (!res.ok) throw new Error(String(res.status)); return res.json(); })
      .then(stats => { if (!cancelled) setState({ loading: false, stats, error: '' }); })
      .catch(() => { if (!cancelled) setState({ loading: false, stats: null, error: t('Could not load the data') }); });
    return () => { cancelled = true; };
  }, [days]);

  const labels = EVENT_LABELS();
  const stats = state.stats;
  const types = stats ? stats.types.filter(ty => ty !== 'share') : [];

  const nameOf = (o) => {
    const base = o.name || o.slug || o.email || t('Unknown');
    return o.deleted ? `${base} ${t('(deleted user)')}` : base;
  };

  const countsTable = (rows, firstHeader, label) => (
    <div className={`${panel} overflow-x-auto`}>
      <table className="min-w-full divide-y divide-border dark:divide-border-dark">
        <thead className="bg-surface dark:bg-surface-dark/50">
          <tr>
            <th className={th}>{firstHeader}</th>
            {types.map(ty => <th key={ty} className={`${th} text-right`}>{labels[ty]}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-border dark:divide-border-dark">
          {rows.map((r, i) => (
            <tr key={`${r.user_id}-${r.slug || i}`}>
              <td className={td}>
                <div className="font-semibold">{label(r)}</div>
                {r.email && <div className="text-xs text-text-muted dark:text-text-muted-dark">{r.email}</div>}
              </td>
              {types.map(ty => <td key={ty} className={`${td} text-right tabular-nums`}>{r.counts[ty] || 0}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <Shell
      title={t('Statistics')}
      subtitle={isOwner ? t('Activity of all the cards of your organisation') : t('Activity of your card')}
      onBack={onBack}
      actions={[7, 30, 90].map(d => (
        <button key={d} onClick={() => setDays(d)} className={d === days ? btnPrimary : btnSecondary}>{t('{days} days', { days: d })}</button>
      ))}
    >
      {state.loading ? (
        <div className="text-center py-12 text-text-secondary dark:text-text-muted-dark">{t('Loading...')}</div>
      ) : state.error ? (
        <div className="text-center py-12 text-red-600">{state.error}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {types.map(ty => (
              <div key={ty} className={`${panel} p-4`}>
                <div className="text-2xl font-bold text-text-primary dark:text-text-primary-dark tabular-nums">{stats.totals[ty] || 0}</div>
                <div className="text-xs uppercase tracking-wider text-text-muted dark:text-text-muted-dark">{labels[ty]}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-text-muted dark:text-text-muted-dark">{t('Visits count once per visitor per day. Your own visits (signed in) and bots are not counted.')}</p>
          {stats.cards.length === 0 ? (
            <div className={`${panel} p-10 text-center text-text-muted dark:text-text-muted-dark`}>{t('No activity in this period.')}</div>
          ) : (
            <>
              <h2 className="text-sm font-semibold text-text-primary dark:text-text-primary-dark">{t('By card')}</h2>
              {countsTable(stats.cards, t('Card'), nameOf)}
              {isOwner && (
                <>
                  <h2 className="text-sm font-semibold text-text-primary dark:text-text-primary-dark">{t('By salesperson')}</h2>
                  {countsTable(stats.sellers, t('Salesperson'), nameOf)}
                </>
              )}
            </>
          )}
        </>
      )}
    </Shell>
  );
}
