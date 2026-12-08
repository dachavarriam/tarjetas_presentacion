import React, { useState } from 'react';
import { FileText, Plus, X, Upload, ExternalLink } from 'lucide-react';
import { trackEvent } from './api';
import { smallInputClass, sectionTitle, hint } from './ui';

const { t } = require('../i18n');

const MAX_DOCUMENTS = 5;
const MAX_CERTIFICATIONS = 12;
const MAX_PROJECTS = 6;

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// --- Vista pública: documentos, certificaciones y proyectos -------------------------------

export function TrustPublic({ data, shortCode, isPreview }) {
  const documents = Array.isArray(data.documents) ? data.documents : [];
  const certifications = Array.isArray(data.certifications) ? data.certifications : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];
  if (!documents.length && !certifications.length && !projects.length) return null;

  const track = () => { if (!isPreview) trackEvent(shortCode, 'link'); };
  const heading = 'text-xs uppercase font-bold tracking-wider text-text-muted-subtle dark:text-text-muted-dark mb-3';

  return (
    <div className="space-y-8 mb-8">
      {documents.length > 0 && (
        <section>
          <h2 className={heading}>{t('Documents')}</h2>
          <div className="flex flex-col gap-2">
            {documents.map(doc => (
              <a
                key={doc.id}
                href={doc.url}
                target="_blank"
                rel="noreferrer"
                onClick={track}
                className="flex items-center gap-3 p-3 rounded-input border border-border dark:border-border-dark bg-surface dark:bg-surface-dark text-text-primary dark:text-text-primary-dark"
              >
                <FileText className="w-5 h-5 shrink-0" />
                <span className="flex-1 text-sm font-semibold truncate">{doc.title}</span>
                <ExternalLink className="w-4 h-4 opacity-50" />
              </a>
            ))}
          </div>
        </section>
      )}

      {certifications.length > 0 && (
        <section>
          <h2 className={heading}>{t('Certifications and brands')}</h2>
          <div className="grid grid-cols-3 gap-3">
            {certifications.map(c => (
              <div key={c.id} className="flex flex-col items-center gap-1 text-center">
                {c.logo && (
                  <div className="w-full aspect-square rounded-input bg-white border border-border-subtle dark:border-border-dark flex items-center justify-center p-2 overflow-hidden">
                    <img src={c.logo} alt={c.name || ''} loading="lazy" className="max-w-full max-h-full object-contain" />
                  </div>
                )}
                {c.name && <span className="text-[11px] font-semibold text-text-secondary dark:text-text-secondary-dark leading-tight">{c.name}</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      {projects.length > 0 && (
        <section>
          <h2 className={heading}>{t('Projects')}</h2>
          <div className="grid grid-cols-2 gap-3">
            {projects.map(p => (
              <figure key={p.id} className="rounded-input overflow-hidden border border-border-subtle dark:border-border-dark bg-surface dark:bg-surface-dark">
                <img src={p.image} alt={p.title || ''} loading="lazy" className="w-full aspect-[4/3] object-cover" />
                {p.title && <figcaption className="px-2 py-1.5 text-xs font-semibold text-text-primary dark:text-text-primary-dark">{p.title}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// --- Editor ---------------------------------------------------------------------------------

async function uploadFile(endpoint, file, csrfToken) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`/api/${endpoint}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': csrfToken },
    body: formData
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || t('Upload failed'));
  return body.url;
}

export function TrustEditor({ data, setData, csrfToken, showAlert }) {
  const [busy, setBusy] = useState(false);
  const documents = Array.isArray(data.documents) ? data.documents : [];
  const certifications = Array.isArray(data.certifications) ? data.certifications : [];
  const projects = Array.isArray(data.projects) ? data.projects : [];

  const setList = (key, list) => setData(prev => ({ ...prev, [key]: list }));
  const updateItem = (key, id, patch) => setData(prev => ({ ...prev, [key]: (prev[key] || []).map(it => (it.id === id ? { ...it, ...patch } : it)) }));
  const removeItem = (key, id) => setData(prev => ({ ...prev, [key]: (prev[key] || []).filter(it => it.id !== id) }));

  const run = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      if (showAlert) showAlert(err.message || t('Upload failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const addDocument = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    run(async () => {
      const url = await uploadFile('upload-document', file, csrfToken);
      setList('documents', [...documents, { id: newId(), title: file.name.replace(/\.pdf$/i, '').slice(0, 120), url }]);
    });
  };

  const addCertification = () => setList('certifications', [...certifications, { id: newId(), name: '', logo: '' }]);

  const uploadLogo = (id, e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    run(async () => updateItem('certifications', id, { logo: await uploadFile('upload', file, csrfToken) }));
  };

  const addProject = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    run(async () => {
      const image = await uploadFile('upload', file, csrfToken);
      setList('projects', [...projects, { id: newId(), title: '', image }]);
    });
  };

  return (
    <div className="space-y-8">
      {busy && <div className="text-sm text-indigo-600 dark:text-indigo-400 animate-pulse">{t('Uploading...')}</div>}

      {/* Documentos */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={sectionTitle}>{t('Documents')}</h3>
          {documents.length < MAX_DOCUMENTS && (
            <label className="text-sm font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 cursor-pointer">
              <Plus className="w-4 h-4" />{t('Add PDF')}
              <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={addDocument} />
            </label>
          )}
        </div>
        <p className={hint}>{t('Brochure or catalogue in PDF (maximum 5 files).')}</p>
        {documents.map(doc => (
          <div key={doc.id} className="flex items-center gap-2 bg-surface dark:bg-surface-dark p-3 rounded-input border border-border dark:border-border-dark">
            <FileText className="w-5 h-5 shrink-0 text-text-muted dark:text-text-muted-dark" />
            <input className={smallInputClass} value={doc.title} maxLength={120} placeholder={t('Document title')} onChange={e => updateItem('documents', doc.id, { title: e.target.value })} />
            <button type="button" onClick={() => removeItem('documents', doc.id)} className="p-1 text-text-muted-subtle hover:text-error-text" aria-label={t('Remove')}><X className="w-4 h-4" /></button>
          </div>
        ))}
      </section>

      {/* Certificaciones y marcas */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={sectionTitle}>{t('Certifications and brands')}</h3>
          {certifications.length < MAX_CERTIFICATIONS && (
            <button type="button" onClick={addCertification} className="text-sm font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1"><Plus className="w-4 h-4" />{t('Add')}</button>
          )}
        </div>
        {certifications.map(c => (
          <div key={c.id} className="flex items-center gap-3 bg-surface dark:bg-surface-dark p-3 rounded-input border border-border dark:border-border-dark">
            <label className="w-14 h-14 shrink-0 rounded-input bg-white border border-border dark:border-border-dark flex items-center justify-center overflow-hidden cursor-pointer" title={t('Upload logo')}>
              {c.logo ? <img src={c.logo} alt="" className="max-w-full max-h-full object-contain" /> : <Upload className="w-5 h-5 text-text-muted-subtle" />}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={e => uploadLogo(c.id, e)} />
            </label>
            <input className={smallInputClass} value={c.name} maxLength={100} placeholder={t('Name (e.g. Hikvision Partner)')} onChange={e => updateItem('certifications', c.id, { name: e.target.value })} />
            <button type="button" onClick={() => removeItem('certifications', c.id)} className="p-1 text-text-muted-subtle hover:text-error-text" aria-label={t('Remove')}><X className="w-4 h-4" /></button>
          </div>
        ))}
      </section>

      {/* Proyectos */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={sectionTitle}>{t('Projects')}</h3>
          {projects.length < MAX_PROJECTS && (
            <label className="text-sm font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 cursor-pointer">
              <Plus className="w-4 h-4" />{t('Add photo')}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={addProject} />
            </label>
          )}
        </div>
        <p className={hint}>{t('Photos of completed projects (maximum 6).')}</p>
        <div className="grid grid-cols-2 gap-3">
          {projects.map(p => (
            <div key={p.id} className="relative bg-surface dark:bg-surface-dark rounded-input border border-border dark:border-border-dark overflow-hidden">
              <img src={p.image} alt="" className="w-full aspect-[4/3] object-cover" />
              <button type="button" onClick={() => removeItem('projects', p.id)} className="absolute top-1 right-1 p-1 rounded-full bg-black/50 text-white" aria-label={t('Remove')}><X className="w-4 h-4" /></button>
              <input className={`${smallInputClass} rounded-none border-0 border-t`} value={p.title} maxLength={120} placeholder={t('Project title')} onChange={e => updateItem('projects', p.id, { title: e.target.value })} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
