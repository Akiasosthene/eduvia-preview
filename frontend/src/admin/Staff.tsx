import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { api, errCode } from '../lib/api';
import { fmtXof } from '../lib/format';
import { Spinner } from '../components/ui-kit';
import { Checklist } from '../portal/Application';
import { Badge, DownloadBtn, Progress, Thread, Timeline } from '../portal/shared';

export function StaffList() {
  const { t } = useTranslation();
  const { lang } = useParams();
  const [items, setItems] = useState<any[] | null>(null);
  useEffect(() => { api.get('/staff/applications').then((r) => setItems(r.data)); }, []);
  if (!items) return <Spinner />;
  return (
    <div data-testid="staff-applications">
      <h1 className="font-heading text-2xl font-black text-ev-blue mb-6">{t('staff.applications')}</h1>
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr>
        {['ref', 'client', 'destination', 'status', 'stage', 'consultant', 'unread'].map((c) => <th key={c} className="px-4 py-3">{t(`staff.col_${c}`)}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">
          {items.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-slate-500">{t('admin.empty')}</td></tr>}
          {items.map((a, i) => (
            <tr key={a.id} data-testid={`staff-app-row-${i}`} className="hover:bg-sky-50/40">
              <td className="px-4 py-3"><Link className="font-bold text-ev-blue" to={`/${lang}/admin/staff/applications/${a.id}`} data-testid={`staff-app-link-${i}`}>{a.ref || t('portal.no_ref')}</Link></td>
              <td className="px-4 py-3">{a.client}</td><td className="px-4 py-3">{a.destination}</td><td className="px-4 py-3"><Badge s={a.status} /></td>
              <td className="px-4 py-3">{a.stage}</td><td className="px-4 py-3">{a.consultant || '—'}</td><td className="px-4 py-3">{a.unread || ''}</td>
            </tr>
          ))}
        </tbody></table></div>
    </div>
  );
}

function QuoteForm({ appId, onDone }: any) {
  const { t } = useTranslation();
  const [f, setF] = useState({ total: '', description_fr: '', description_en: '', installments: '1', valid_until: '' });
  const send = async () => {
    try { await api.post('/staff/quotes', { ...f, application_id: appId, total: Number(f.total), installments: Number(f.installments) }); toast.success(t('staff.quote_sent')); onDone(); }
    catch (e) { toast.error(t(`errors.${errCode(e)}`)); }
  };
  const inp = (k: string, type = 'text') => <input data-testid={`staff-quote-${k}`} type={type} className="input" placeholder={t(`staff.q_${k}`)} value={(f as any)[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />;
  return <div className="grid sm:grid-cols-2 gap-2">{inp('total', 'number')}{inp('installments', 'number')}{inp('description_fr')}{inp('description_en')}{inp('valid_until', 'date')}
    <button data-testid="staff-quote-send" onClick={send} className="btn-orange btn-sm">{t('staff.send_quote')}</button></div>;
}

function PaymentForm({ inv, onDone }: any) {
  const { t } = useTranslation();
  const [f, setF] = useState({ amount: '', method: 'cash', date: '' });
  const rec = async () => {
    try { await api.post(`/staff/invoices/${inv.id}/payments`, { ...f, amount: Number(f.amount) }); toast.success(t('staff.payment_ok')); onDone(); }
    catch (e) { toast.error(t(`errors.${errCode(e)}`)); }
  };
  return <div className="flex flex-wrap gap-2 mt-2">
    <input data-testid={`staff-pay-amount-${inv.ref}`} type="number" className="input !w-36" placeholder={t('portal.amount')} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
    <select data-testid={`staff-pay-method-${inv.ref}`} className="input !w-40" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{['cash', 'transfer', 'mobile_money'].map((m) => <option key={m} value={m}>{t(`staff.m_${m}`)}</option>)}</select>
    <input type="date" className="input !w-40" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
    <button data-testid={`staff-pay-submit-${inv.ref}`} onClick={rec} className="btn-blue btn-sm">{t('staff.record_payment')}</button></div>;
}

export function StaffDetail() {
  const { t } = useTranslation();
  const { id, lang = 'fr' } = useParams();
  const [a, setA] = useState<any>(null);
  const [stage, setStage] = useState(0);
  const load = () => api.get(`/staff/applications/${id}`).then((r) => { setA(r.data); setStage(r.data.stage_index); });
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a) return <Spinner />;
  const act = async (fn: () => Promise<any>, ok = 'admin.saved') => { try { await fn(); toast.success(t(ok)); load(); } catch (e) { toast.error(t(`errors.${errCode(e)}`)); } };
  const review = (docId: string, status: string) => {
    const reason = status === 'rejected' ? window.prompt(t('staff.reject_reason')) : '';
    if (status === 'rejected' && !reason) return;
    act(() => api.post(`/staff/documents/${docId}/review`, { status, reason }));
  };
  const Card = ({ title, children, testid }: any) => <section data-testid={testid} className="card p-5 min-w-0"><h2 className="font-bold text-ev-blue mb-3">{title}</h2>{children}</section>;
  return (
    <div className="space-y-6" data-testid="staff-app-detail">
      <div className="card p-5">
        <div className="flex flex-wrap justify-between gap-3"><div><h1 className="font-heading text-xl font-black text-ev-blue">{a.ref || t('portal.no_ref')} · {a.destination_name} · {a.workflow_name}</h1>
          <p className="text-sm text-slate-500">{a.client?.name} · {a.client?.email} · {a.client?.phone}</p></div><Badge s={a.status} testid="staff-app-status" /></div>
        <div className="mt-4"><Progress stages={a.stages} index={a.stage_index} progress={a.progress} /></div>
        <div className="flex flex-wrap gap-2 mt-4">
          <select data-testid="staff-stage-select" className="input !w-auto" value={stage} onChange={(e) => setStage(Number(e.target.value))}>{a.stages.map((s: string, i: number) => <option key={i} value={i}>{i + 1}. {s}</option>)}</select>
          <button data-testid="staff-stage-save" className="btn-blue btn-sm" onClick={() => act(() => api.post(`/staff/applications/${a.id}/stage`, { stage_index: stage }))}>{t('staff.change_stage')}</button>
          {a.status !== 'draft' && a.status !== 'reopened' && <button data-testid="staff-reopen" className="btn-outline btn-sm" onClick={() => act(() => api.post(`/staff/applications/${a.id}/reopen`))}>{t('staff.reopen')}</button>}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title={t('portal.apptab_documents')}><Checklist app={a} onReview={review} /></Card>
        <Card title={t('portal.apptab_messages')}><Thread lang={lang} messages={a.messages} onSend={async (fd) => { await api.post(`/staff/applications/${a.id}/messages`, fd); load(); }} /></Card>
        <Card title={t('portal.quotes')} testid="staff-quotes">
          {a.quotes.map((q: any) => <p key={q.id} className="text-sm flex flex-wrap gap-2 items-center py-1"><b>{q.ref}</b>{q.total ? fmtXof(q.total) : '—'}<Badge s={q.status} /><DownloadBtn path={`/files/quotes/${q.id}.pdf`} label="PDF" /></p>)}
          <div className="mt-4"><QuoteForm appId={a.id} onDone={load} /></div>
        </Card>
        <Card title={t('portal.invoices')} testid="staff-invoices">
          {a.invoices.length === 0 && <p className="text-sm text-slate-500">{t('portal.none')}</p>}
          {a.invoices.map((v: any) => (
            <div key={v.id} className="py-2 border-b border-slate-100 text-sm"><p className="flex flex-wrap gap-2 items-center"><b>{v.ref}</b><Badge s={v.status} />{t('portal.paid')} {fmtXof(v.paid)} / {fmtXof(v.total)}<DownloadBtn path={`/files/invoices/${v.id}.pdf`} label="PDF" /></p>
              {v.status !== 'paid' && <PaymentForm inv={v} onDone={load} />}</div>
          ))}
        </Card>
        <Card title={t('portal.apptab_form')}>{a.form_fields.map((f: any) => <p key={f.key} className="text-sm"><span className="text-slate-500">{f.label}:</span> {a.fields?.[f.key] || '—'}</p>)}</Card>
        <Card title={t('portal.apptab_history')}><Timeline items={a.timeline} lang={lang} /></Card>
      </div>
    </div>
  );
}
