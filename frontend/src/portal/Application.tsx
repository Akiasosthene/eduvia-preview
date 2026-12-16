import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AlertTriangle, Loader2, Upload } from 'lucide-react';
import { api, errCode } from '../lib/api';
import { useSite } from '../lib/site';
import { Spinner } from '../components/ui-kit';
import { AuthorizedNotice } from '../components/sections/Pricing';
import { Badge, DownloadBtn, Progress, Thread, Timeline } from './shared';

export function Checklist({ app, onUpload, onReview }: any) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3" data-testid="doc-checklist">
      {app.checklist.map((c: any, i: number) => (
        <div key={c.key} className="card p-4 min-w-0" data-testid={`doc-item-${c.key}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-slate-800">{c.name}{c.mandatory && <span className="text-red-500"> *</span>}</p>
            <Badge s={c.status} testid={`doc-status-${c.key}`} />
          </div>
          {c.status === 'rejected' && c.reason && <p data-testid={`doc-reason-${c.key}`} className="text-xs text-red-600 mt-1">{t('portal.reason')}: {c.reason}</p>}
          {c.versions.length > 0 && (
            <ul className="mt-2 space-y-1">
              {c.versions.map((v: any) => (
                <li key={v.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-500" data-testid={`doc-version-${c.key}-${v.version}`}>
                  <span>v{v.version}</span><DownloadBtn path={`/files/documents/${v.id}`} label={v.original_name} testid={`doc-download-${c.key}-${v.version}`} /><Badge s={v.status} />
                  {onReview && v.status === 'uploaded' && <>
                    <button data-testid={`doc-approve-${c.key}-${v.version}`} className="font-bold text-emerald-700" onClick={() => onReview(v.id, 'approved')}>{t('portal.approve')}</button>
                    <button data-testid={`doc-reject-${c.key}-${v.version}`} className="font-bold text-red-600" onClick={() => onReview(v.id, 'rejected')}>{t('portal.reject')}</button>
                  </>}
                </li>
              ))}
            </ul>
          )}
          {onUpload && c.status !== 'approved' && <UploadButton testid={`doc-upload-${c.key}`} onFile={(f: File) => onUpload(c.key, f)} label={c.versions.length ? t('portal.replace') : t('portal.upload')} />}
          {i === 0 && onUpload && <p className="text-[11px] text-slate-400 mt-2">{t('portal.doc_limits')}</p>}
        </div>
      ))}
    </div>
  );
}

function UploadButton({ onFile, label, testid }: any) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input ref={ref} data-testid={`${testid}-input`} type="file" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return; setBusy(true); try { await onFile(f); } finally { setBusy(false); if (ref.current) ref.current.value = ''; }
      }} />
      <button type="button" data-testid={testid} disabled={busy} onClick={() => ref.current?.click()} className="btn-outline btn-sm mt-3">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}{label}</button>
    </>
  );
}

function FormTab({ app, setApp }: any) {
  const { t } = useTranslation();
  const [fields, setFields] = useState<any>(app.fields || {});
  const [missing, setMissing] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const save = async () => { const r = await api.put(`/portal/applications/${app.id}`, { fields }); setApp(r.data); return r.data; };
  const submit = async () => {
    setBusy('submit'); setMissing([]);
    try { if (app.editable) await save(); const r = await api.post(`/portal/applications/${app.id}/submit`); setApp(r.data); toast.success(t('portal.submitted_ok', { ref: r.data.ref })); }
    catch (e: any) { if (errCode(e) === 'missing_items') setMissing(e.response.data.detail.items); else toast.error(t(`errors.${errCode(e)}`)); }
    finally { setBusy(''); }
  };
  return (
    <div className="space-y-4">
      {!app.editable && <p className="text-sm text-slate-500 bg-slate-100 rounded-xl p-3" data-testid="form-readonly">{t('portal.readonly')}</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        {app.form_fields.map((f: any) => (
          <label key={f.key} className={f.kind === 'textarea' ? 'sm:col-span-2' : ''}><span className="label">{f.label}{f.required && ' *'}</span>
            {f.kind === 'textarea' ? <textarea data-testid={`app-field-${f.key}`} rows={3} disabled={!app.editable} className="input" value={fields[f.key] || ''} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} />
              : <input data-testid={`app-field-${f.key}`} type={f.kind === 'date' ? 'date' : f.kind === 'number' ? 'number' : 'text'} disabled={!app.editable} className="input" value={fields[f.key] || ''} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} />}
          </label>
        ))}
      </div>
      {missing.length > 0 && (
        <div data-testid="submit-missing" className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
          <p className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4" />{t('portal.missing_title')}</p>
          <ul className="list-disc pl-6 mt-2">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}
      {app.editable && (
        <div className="flex flex-wrap gap-2">
          <button data-testid="app-save-button" className="btn-outline" disabled={!!busy} onClick={async () => { setBusy('save'); try { await save(); toast.success(t('admin.saved')); } finally { setBusy(''); } }}>{t('portal.save_draft')}</button>
          <button data-testid="app-submit-button" className="btn-orange" disabled={!!busy} onClick={submit}>{busy === 'submit' && <Loader2 className="w-4 h-4 animate-spin" />}{t('portal.submit')}</button>
        </div>
      )}
    </div>
  );
}

export default function ApplicationView() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { lang } = useSite();
  const [app, setApp] = useState<any>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [tab, setTab] = useState('form');
  useEffect(() => {
    api.get(`/portal/applications/${id}`).then((r) => setApp(r.data));
    api.get(`/portal/applications/${id}/messages`).then((r) => setMsgs(r.data));
  }, [id, lang]);
  if (!app) return <Spinner />;
  const upload = async (key: string, f: File) => {
    const fd = new FormData(); fd.append('file', f);
    try { const r = await api.post(`/portal/applications/${app.id}/documents/${key}`, fd); setApp(r.data); toast.success(t('portal.uploaded')); }
    catch (e: any) { toast.error(t(`errors.${errCode(e)}`, e?.response?.data?.detail || {})); }
  };
  return (
    <div data-testid="application-view" className="space-y-6 min-w-0">
      <div className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><h2 className="font-heading text-xl sm:text-2xl font-black text-ev-blue">{app.destination_name} · {app.workflow_name}</h2>
            <p className="text-sm text-slate-500"><span data-testid="app-ref">{app.ref || t('portal.no_ref')}</span>{app.package_name ? ` · ${app.package_name}` : ''}{app.consultant ? ` · ${t('portal.consultant')}: ${app.consultant}` : ''}</p></div>
          <Badge s={app.status} testid="app-status" />
        </div>
        {app.authorized_notice && <div className="mt-3"><AuthorizedNotice /></div>}
        <div className="mt-5"><Progress stages={app.stages} index={app.stage_index} progress={app.progress} /></div>
      </div>
      <div className="flex gap-1 overflow-x-auto">
        {['form', 'documents', 'messages', 'history'].map((k) => <button key={k} data-testid={`app-tab-${k}`} onClick={() => setTab(k)} className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap ${tab === k ? 'bg-ev-orange text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>{t(`portal.apptab_${k}`)}</button>)}
      </div>
      <div className="card p-5 sm:p-6 min-w-0">
        {tab === 'form' && <FormTab app={app} setApp={setApp} />}
        {tab === 'documents' && <Checklist app={app} onUpload={upload} />}
        {tab === 'messages' && <Thread lang={lang} messages={msgs} onSend={async (fd) => { const r = await api.post(`/portal/applications/${app.id}/messages`, fd); setMsgs(r.data); }} />}
        {tab === 'history' && <Timeline items={app.timeline} lang={lang} />}
      </div>
    </div>
  );
}
