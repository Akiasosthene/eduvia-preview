import React, { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, CalendarDays, LogOut, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useSite } from '../lib/site';
import { appPath } from '../lib/routes';
import { fmtXof } from '../lib/format';
import { Spinner } from '../components/ui-kit';
import Seo from '../components/public/Seo';
import { Badge, Progress, fmtWhen } from './shared';
import ApplicationView from './Application';
import { Appointments, Billing, NewApplication, Profile } from './Other';

export const usePortalBase = () => { const { lang } = useSite(); return appPath('dashboard', lang); };

function BellMenu() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const [data, setData] = useState<any>({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => { api.get('/portal/notifications').then((r) => setData(r.data)); }, [location.pathname]);
  const toggle = async () => {
    setOpen(!open);
    if (!open && data.unread) { await api.post('/portal/notifications/read'); setData({ ...data, unread: 0 }); }
  };
  return (
    <div className="relative">
      <button data-testid="notification-bell" onClick={toggle} aria-label={t('portal.notifications')} className="relative w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-ev-blue">
        <Bell className="w-5 h-5" />
        {data.unread > 0 && <span data-testid="notification-count" className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-ev-orange text-white text-[11px] font-bold flex items-center justify-center">{data.unread}</span>}
      </button>
      {open && (
        <div data-testid="notification-list" className="absolute right-0 mt-2 w-[min(90vw,340px)] max-h-96 overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-100 p-2 z-40">
          {data.items.length === 0 && <p className="p-4 text-sm text-slate-500">{t('portal.no_notifications')}</p>}
          {data.items.map((n: any) => (
            <div key={n.id} className={`p-3 rounded-xl text-sm ${n.read ? '' : 'bg-sky-50'}`}>
              <p className="font-bold text-ev-blue">{n.title}</p><p className="text-slate-600">{n.text}</p><p className="text-[11px] text-slate-400 mt-1">{fmtWhen(n.created_at, lang)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Dashboard() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const base = usePortalBase();
  const [d, setD] = useState<any>(null);
  useEffect(() => { api.get('/portal/dashboard').then((r) => setD(r.data)); }, []);
  if (!d) return <Spinner />;
  return (
    <div className="space-y-8" data-testid="portal-dashboard">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[['applications', d.applications.length], ['appointments', d.appointments.length], ['unread_messages', d.unread_messages], ['outstanding', d.outstanding.length]].map(([k, v]) => (
          <div key={k} className="card p-4" data-testid={`dash-stat-${k}`}><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t(`portal.stat_${k}`)}</p><p className="font-heading text-2xl font-black text-ev-blue">{v}</p></div>
        ))}
      </div>
      <section>
        <div className="flex items-center justify-between gap-3 mb-4"><h2 className="font-heading text-xl font-black text-ev-blue">{t('portal.my_applications')}</h2>
          <Link to={`${base}/new`} data-testid="start-application-button" className="btn-orange btn-sm"><Plus className="w-4 h-4" />{t('portal.start')}</Link></div>
        {d.applications.length === 0 ? (
          <div className="card p-10 text-center" data-testid="applications-empty"><p className="text-slate-500">{t('portal.empty')}</p>
            <Link to={`${base}/new`} className="btn-orange mt-5">{t('portal.start')}</Link></div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {d.applications.map((a: any, i: number) => (
              <Link key={a.id} to={`${base}/applications/${a.id}`} data-testid={`application-card-${i}`} className="card p-5 hover:-translate-y-1 transition-transform block min-w-0">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-heading font-black text-ev-blue truncate">{a.destination_name} · {a.workflow_name}</p>
                  <p className="text-xs text-slate-400">{a.ref || t('portal.no_ref')}{a.package_name ? ` · ${a.package_name}` : ''}</p></div><Badge s={a.status} /></div>
                <p className="text-sm mt-3"><span className="text-slate-500">{t('portal.current_stage')}:</span> <b className="text-ev-blue">{a.current_stage}</b></p>
                <div className="mt-3"><Progress stages={[]} index={a.stage_index} progress={a.progress} /></div>
                {a.next_actions.length > 0 && <p className="text-xs text-amber-700 mt-3">{t('portal.next_actions')}: {a.next_actions.join(', ')}</p>}
              </Link>
            ))}
          </div>
        )}
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-5"><h3 className="font-bold text-ev-blue mb-3 flex items-center gap-2"><CalendarDays className="w-4 h-4" />{t('portal.upcoming')}</h3>
          {d.appointments.length === 0 ? <p className="text-sm text-slate-500">{t('portal.none')}</p> : d.appointments.map((b: any) => <p key={b.id} data-testid="dash-appointment" className="text-sm">{fmtWhen(b.slot, lang)} · {t(`booking.channel_${b.channel}`)}</p>)}
          <Link to={`${base}/appointments`} className="text-sm font-semibold text-ev-orange mt-3 inline-block">{t('portal.book')}</Link></section>
        <section className="card p-5"><h3 className="font-bold text-ev-blue mb-3">{t('portal.outstanding')}</h3>
          {d.outstanding.length === 0 ? <p className="text-sm text-slate-500">{t('portal.none')}</p> : d.outstanding.map((i: any) => <p key={i.id} className="text-sm flex justify-between gap-2"><span>{i.ref}</span><span className="font-bold">{fmtXof(i.remaining)}</span></p>)}
          <Link to={`${base}/billing`} className="text-sm font-semibold text-ev-orange mt-3 inline-block">{t('portal.see_billing')}</Link></section>
      </div>
    </div>
  );
}

export default function PortalApp() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const { user, ready, logout } = useAuth();
  const base = usePortalBase();
  if (!ready || window.location.hash.includes('session_id=')) return <Spinner />;
  if (!user) return <Navigate to={appPath('login', lang)} replace />;
  if (user.role !== 'client') return <Navigate to={`/${lang}/admin`} replace />;
  const tabs = [['', 'dashboard'], ['/appointments', 'appointments'], ['/billing', 'billing'], ['/profile', 'profile']];
  return (
    <section className="min-h-screen pt-28 sm:pt-32 pb-20 bg-slate-50" data-testid="client-portal">
      <Seo title={t('dashboard.title')} alternates={{ fr: appPath('dashboard', 'fr'), en: appPath('dashboard', 'en') }} />
      <div className="container-x">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="min-w-0"><p className="eyebrow">{t('dashboard.title')}</p><h1 className="font-heading text-2xl sm:text-3xl font-black text-ev-blue truncate" data-testid="portal-hello">{t('dashboard.hello', { name: user.name })}</h1></div>
          <div className="flex items-center gap-2"><BellMenu /><button data-testid="portal-logout-button" onClick={logout} className="btn-outline btn-sm"><LogOut className="w-4 h-4" /><span className="hidden sm:inline">{t('auth.logout')}</span></button></div>
        </div>
        <nav className="flex gap-1 overflow-x-auto mb-8 bg-white rounded-full p-1 border border-slate-200 w-full sm:w-fit">
          {tabs.map(([p, k]) => <NavLink key={k} end to={base + p} data-testid={`portal-tab-${k}`} className={({ isActive }) => `px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap ${isActive ? 'bg-ev-blue text-white' : 'text-slate-600 hover:text-ev-blue'}`}>{t(`portal.tab_${k}`)}</NavLink>)}
        </nav>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="new" element={<NewApplication />} />
          <Route path="applications/:id" element={<ApplicationView />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="billing" element={<Billing />} />
          <Route path="profile" element={<Profile />} />
        </Routes>
      </div>
    </section>
  );
}
