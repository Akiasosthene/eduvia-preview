import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { api, errCode } from '../lib/api';
import { useSite } from '../lib/site';
import { useAuth } from '../lib/auth';
import { appPath } from '../lib/routes';
import { fmtXof } from '../lib/format';
import { Spinner } from '../components/ui-kit';
import { useItems } from '../components/sections/Lists';
import { SlotPicker } from '../components/sections/Forms';
import { AuthorizedNotice } from '../components/sections/Pricing';
import { Badge, DownloadBtn, fmtWhen } from './shared';

const applies = (ids: string[] | undefined, id: string) => !ids?.length || ids.includes(id);

export function NewApplication() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const navigate = useNavigate();
  const dests = useItems('destination');
  const pkgs = useItems('package');
  const [wfs, setWfs] = useState<any[] | null>(null);
  const [f, setF] = useState({ workflow_id: '', destination_id: '', package_id: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/portal/workflows').then((r) => { setWfs(r.data); if (r.data[0]) setF((x) => ({ ...x, workflow_id: r.data[0].id })); }); }, [lang]);
  if (!wfs) return <Spinner />;
  const wf = wfs.find((w) => w.id === f.workflow_id);
  const create = async () => {
    setBusy(true);
    try { const r = await api.post('/portal/applications', { ...f, package_id: f.package_id || null }); navigate(`${appPath('dashboard', lang)}/applications/${r.data.id}`); }
    catch (e) { toast.error(t(`errors.${errCode(e)}`)); } finally { setBusy(false); }
  };
  return (
    <div className="card p-5 sm:p-8 max-w-3xl space-y-6" data-testid="new-application">
      <h2 className="font-heading text-xl font-black text-ev-blue">{t('portal.start')}</h2>
      <div><p className="label">{t('portal.workflow')}</p>
        <div className="flex flex-wrap gap-2">{wfs.map((w) => <button key={w.id} data-testid={`workflow-option-${w.profile_type}`} onClick={() => setF({ ...f, workflow_id: w.id })} className={`btn-sm btn border-2 ${f.workflow_id === w.id ? 'border-ev-orange bg-orange-50 text-ev-blue' : 'border-slate-200'}`}>{w.name}</button>)}</div>
        {wf && <ol className="mt-3 text-xs text-slate-500 flex flex-wrap gap-x-3" data-testid="workflow-stages">{wf.stages.map((s: any, i: number) => <li key={s.key}>{i + 1}. {s.name}</li>)}</ol>}
        {wf?.authorized_notice && <div className="mt-2"><AuthorizedNotice /></div>}
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <label><span className="label">{t('quote.destination')}</span>
          <select data-testid="new-app-destination" className="input" value={f.destination_id} onChange={(e) => setF({ ...f, destination_id: e.target.value, package_id: '' })}>
            <option value="">{t('form.choose')}</option>{dests.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        <label><span className="label">{t('quote.package')}</span>
          <select data-testid="new-app-package" className="input" value={f.package_id} onChange={(e) => setF({ ...f, package_id: e.target.value })}>
            <option value="">—</option>{pkgs.filter((p) => f.destination_id && applies(p.destinations, f.destination_id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      </div>
      <button data-testid="new-app-create" disabled={busy || !f.workflow_id || !f.destination_id} onClick={create} className="btn-orange">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('portal.create_draft')}</button>
    </div>
  );
}

export function Appointments() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const [items, setItems] = useState<any[]>([]);
  const [days, setDays] = useState<any[]>([]);
  const [day, setDay] = useState('');
  const [slot, setSlot] = useState('');
  const [channel, setChannel] = useState('whatsapp');
  const [apps, setApps] = useState<any[]>([]);
  const [appId, setAppId] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => {
    api.get('/portal/appointments').then((r) => setItems(r.data));
    api.get('/public/booking/slots').then((r) => { setDays(r.data.days); setDay((c) => c || r.data.days.find((x: any) => x.slots.length)?.date || ''); });
  };
  useEffect(() => { load(); api.get('/portal/applications').then((r) => setApps(r.data)); }, []);
  const book = async () => {
    setBusy(true);
    try { await api.post('/portal/appointments', { slot, channel, application_id: appId || null }); toast.success(t('booking.success_title')); setSlot(''); load(); }
    catch (e) { toast.error(t(`errors.${errCode(e)}`)); load(); } finally { setBusy(false); }
  };
  const cancel = async (id: string) => {
    try { await api.post(`/portal/appointments/${id}/cancel`); toast.success(t('portal.cancelled')); load(); }
    catch (e) { toast.error(t(`errors.${errCode(e)}`)); }
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" data-testid="portal-appointments">
      <div className="card p-5 min-w-0"><h2 className="font-bold text-ev-blue mb-4">{t('portal.my_appointments')}</h2>
        {items.length === 0 && <p className="text-sm text-slate-500">{t('portal.none')}</p>}
        {items.map((b, i) => (
          <div key={b.id} data-testid={`appointment-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-slate-100 text-sm">
            <span>{fmtWhen(b.slot, lang)} · {t(`booking.channel_${b.channel}`)}</span>
            <span className="flex items-center gap-2"><Badge s={b.status} />{b.status === 'confirmed' && <button data-testid={`appointment-cancel-${i}`} className="text-xs font-bold text-red-600" onClick={() => cancel(b.id)}>{t('portal.cancel')}</button>}</span>
          </div>
        ))}
      </div>
      <div className="card p-5 space-y-4 min-w-0"><h2 className="font-bold text-ev-blue">{t('portal.book')}</h2>
        <SlotPicker days={days} day={day} setDay={setDay} slot={slot} setSlot={setSlot} />
        <div className="grid sm:grid-cols-2 gap-3">
          <select data-testid="appointment-channel" className="input" value={channel} onChange={(e) => setChannel(e.target.value)}>{['in_person', 'phone', 'whatsapp', 'video'].map((c) => <option key={c} value={c}>{t(`booking.channel_${c}`)}</option>)}</select>
          <select data-testid="appointment-application" className="input" value={appId} onChange={(e) => setAppId(e.target.value)}><option value="">{t('portal.no_application')}</option>{apps.map((a) => <option key={a.id} value={a.id}>{a.ref || a.destination_name}</option>)}</select>
        </div>
        <button data-testid="appointment-book-button" disabled={!slot || busy} onClick={book} className="btn-orange">{t('booking.submit')}</button>
      </div>
    </div>
  );
}

export function Billing() {
  const { t } = useTranslation();
  const [d, setD] = useState<any>(null);
  const load = () => api.get('/portal/billing').then((r) => setD(r.data));
  useEffect(() => { load(); }, []);
  if (!d) return <Spinner />;
  const accept = async (id: string) => {
    try { await api.post(`/portal/quotes/${id}/accept`); toast.success(t('portal.accepted_ok')); load(); } catch (e) { toast.error(t(`errors.${errCode(e)}`)); }
  };
  return (
    <div className="space-y-6" data-testid="portal-billing">
      <section className="card p-5 min-w-0"><h2 className="font-bold text-ev-blue mb-3">{t('portal.quotes')}</h2>
        {d.quotes.length === 0 && <p className="text-sm text-slate-500">{t('portal.none')}</p>}
        {d.quotes.map((q: any, i: number) => (
          <div key={q.id} data-testid={`quote-row-${i}`} className="flex flex-wrap items-center gap-3 py-3 border-b border-slate-100 text-sm">
            <b className="text-ev-blue">{q.ref}</b><span className="flex-1 min-w-[120px] text-slate-600">{q.destination_name} {q.description ? `— ${q.description}` : ''}</span>
            <span className="font-bold">{q.total ? fmtXof(q.total) : '—'}</span><Badge s={q.status} testid={`quote-status-${i}`} />
            {['fr', 'en'].map((l) => <DownloadBtn key={l} path={`/files/quotes/${q.id}.pdf?lang=${l}`} label={`PDF ${l.toUpperCase()}`} testid={`quote-pdf-${l}-${i}`} />)}
            {q.status === 'sent' && q.total > 0 && <button data-testid={`quote-accept-${i}`} onClick={() => accept(q.id)} className="btn-orange btn-sm">{t('portal.accept')}</button>}
          </div>
        ))}
      </section>
      <section className="card p-5 min-w-0"><h2 className="font-bold text-ev-blue mb-3">{t('portal.invoices')}</h2>
        {d.invoices.length === 0 && <p className="text-sm text-slate-500">{t('portal.none')}</p>}
        {d.invoices.map((v: any, i: number) => (
          <div key={v.id} data-testid={`invoice-row-${i}`} className="py-3 border-b border-slate-100 text-sm">
            <div className="flex flex-wrap items-center gap-3"><b className="text-ev-blue">{v.ref}</b><Badge s={v.status} testid={`invoice-status-${i}`} />
              <span>{t('quote.total')}: <b>{fmtXof(v.total)}</b></span><span data-testid={`invoice-paid-${i}`}>{t('portal.paid')}: {fmtXof(v.paid)}</span><span data-testid={`invoice-remaining-${i}`}>{t('portal.remaining')}: {fmtXof(v.remaining)}</span>
              {['fr', 'en'].map((l) => <DownloadBtn key={l} path={`/files/invoices/${v.id}.pdf?lang=${l}`} label={`PDF ${l.toUpperCase()}`} testid={`invoice-pdf-${l}-${i}`} />)}</div>
            <div className="overflow-x-auto"><table className="mt-2 text-xs w-full min-w-[420px]"><thead className="text-slate-400"><tr><th className="text-left">#</th><th className="text-left">{t('portal.due')}</th><th className="text-right">{t('portal.amount')}</th><th className="text-right">{t('portal.paid')}</th><th className="text-right">{t('portal.remaining')}</th></tr></thead>
              <tbody>{v.installments.map((s: any) => <tr key={s.n}><td>{s.n}</td><td>{s.due_date}</td><td className="text-right">{fmtXof(s.amount)}</td><td className="text-right">{fmtXof(s.paid)}</td><td className="text-right">{fmtXof(s.remaining)}</td></tr>)}</tbody></table></div>
          </div>
        ))}
      </section>
      {d.instructions && <section className="card p-5 prose-ev text-sm text-slate-600" data-testid="payment-instructions"><ReactMarkdown>{d.instructions}</ReactMarkdown></section>}
    </div>
  );
}

const PROFILE = ['first_name', 'last_name', 'birth_date', 'nationality', 'residence_country', 'phone', 'whatsapp', 'education_level', 'occupation'];

export function Profile() {
  const { t } = useTranslation();
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [p, setP] = useState<any>(null);
  useEffect(() => { api.get('/portal/profile').then((r) => setP(r.data)); }, []);
  if (!p) return <Spinner />;
  const save = async () => {
    const r = await api.put('/portal/profile', p);
    setSession(localStorage.getItem('eduvia_token') || '', r.data);
    toast.success(t('admin.saved'));
    navigate(appPath('dashboard', r.data.lang) + '/profile');
  };
  return (
    <div className="card p-5 sm:p-8 max-w-3xl" data-testid="portal-profile">
      <p className="text-sm text-slate-500 mb-4">{p.email} · {t(`auth.profile_${p.profile_type}`)}</p>
      <div className="grid sm:grid-cols-2 gap-4">
        {PROFILE.map((k) => <label key={k}><span className="label">{t(`portal.f_${k}`)}</span><input data-testid={`profile-${k}`} type={k === 'birth_date' ? 'date' : 'text'} className="input" value={p[k] || ''} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></label>)}
        <label><span className="label">{t('portal.f_lang')}</span><select data-testid="profile-lang" className="input" value={p.lang || 'fr'} onChange={(e) => setP({ ...p, lang: e.target.value })}><option value="fr">Français</option><option value="en">English</option></select></label>
      </div>
      <button data-testid="profile-save-button" onClick={save} className="btn-orange mt-6">{t('admin.save')}</button>
    </div>
  );
}
