import React, { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExternalLink, LayoutDashboard, LogOut, Menu as MenuIcon, X } from 'lucide-react';
import { api, mediaUrl } from '../lib/api';
import { useAuth, CMS_ROLES } from '../lib/auth';
import { useSite } from '../lib/site';
import { appPath, Lang } from '../lib/routes';
import { Spinner } from '../components/ui-kit';
import LangSwitch from '../components/public/LangSwitch';
import ItemList from './ItemList';
import ItemEditorRoute, { KeyedEditor } from './ItemEditor';
import MediaLibrary from './MediaLibrary';
import Records from './Records';
import { TYPES } from './schemas';
import { StaffDetail, StaffList } from './Staff';

const SETTINGS_KEYS = ['branding', 'contact', 'footer', 'social', 'seo', 'booking', 'payment'];
const GROUPS = ['site', 'offer', 'pricing', 'content', 'portal'];

function Sidebar({ onNavigate }: any) {
  const { t } = useTranslation();
  const { lang } = useParams();
  const { user } = useAuth();
  const base = `/${lang}/admin`;
  const L = ({ to, label, testid }: any) => (
    <NavLink end to={to} onClick={onNavigate} data-testid={testid}
      className={({ isActive }) => `block px-3 py-1.5 rounded-lg text-sm transition-colors ${isActive ? 'bg-white/10 text-white font-semibold' : 'text-slate-300 hover:text-white hover:bg-white/5'}`}>{label}</NavLink>
  );
  const H = ({ children }: any) => <p className="px-3 pt-5 pb-1 text-[10px] font-black uppercase tracking-[0.2em] text-ev-sky/80">{children}</p>;
  const cms = CMS_ROLES.includes(user?.role);
  return (
    <nav className="space-y-0.5" data-testid="admin-sidebar">
      {cms && <L to={base} label={t('admin.dashboard')} testid="admin-nav-dashboard" />}
      {['admin', 'consultant'].includes(user?.role) && <><H>{t('staff.group')}</H><L to={`${base}/staff/applications`} label={t('staff.applications')} testid="admin-nav-staff-applications" /></>}
      {cms && GROUPS.map((g) => (
        <React.Fragment key={g}>
          <H>{t(`admin.group_${g}`)}</H>
          {Object.keys(TYPES).filter((k) => TYPES[k].group === g).map((k) => <L key={k} to={`${base}/content/${k}`} label={t(`types.${k}_plural`)} testid={`admin-nav-${k}`} />)}
          {g === 'site' && <><L to={`${base}/menus/main`} label={t('admin.menu_main')} testid="admin-nav-menu-main" /><L to={`${base}/menus/footer`} label={t('admin.menu_footer')} testid="admin-nav-menu-footer" /><L to={`${base}/media`} label={t('media.title')} testid="admin-nav-media" /></>}
        </React.Fragment>
      ))}
      {cms && <H>{t('admin.group_settings')}</H>}
      {cms && SETTINGS_KEYS.map((k) => <L key={k} to={`${base}/settings/${k}`} label={t(`settingsKeys.${k}`)} testid={`admin-nav-settings-${k}`} />)}
      {user?.role === 'admin' && <>
        <H>{t('admin.group_crm')}</H>
        {['leads', 'quotes', 'bookings', 'messages', 'emails', 'users'].map((k) => <L key={k} to={`${base}/records/${k}`} label={t(`records.${k}`)} testid={`admin-nav-records-${k}`} />)}
      </>}
    </nav>
  );
}

function Dashboard() {
  const { t } = useTranslation();
  const { lang } = useParams();
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  useEffect(() => { if (user?.role === 'admin') api.get('/admin/stats').then((r) => setStats(r.data)); }, [user]);
  return (
    <div data-testid="admin-dashboard">
      <h1 className="font-heading text-2xl sm:text-3xl font-black text-ev-blue">{t('admin.welcome', { name: user?.name })}</h1>
      <p className="text-slate-500 mt-2">{t('admin.welcome_text')}</p>
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mt-8">
          {['leads', 'quotes', 'bookings', 'messages', 'emails', 'users'].map((k) => (
            <Link key={k} to={`/${lang}/admin/records/${k}`} data-testid={`stat-${k}`} className="card p-5 hover:-translate-y-1 transition-transform">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{t(`records.${k}`)}</p>
              <p className="font-heading text-3xl font-black text-ev-blue mt-1">{stats[k]}</p>
            </Link>
          ))}
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3 mt-8">
        {[['page', 'admin.quick_pages'], ['destination', 'admin.quick_destinations'], ['promotion', 'admin.quick_promos']].map(([k, label]) => (
          <Link key={k} to={`/${lang}/admin/content/${k}`} className="card p-6 hover:border-ev-orange transition-colors"><p className="font-bold text-ev-blue">{t(label)}</p><p className="text-sm text-slate-500 mt-1">{t(`${label}_text`)}</p></Link>
        ))}
      </div>
    </div>
  );
}

export default function AdminApp() {
  const { t } = useTranslation();
  const { lang } = useParams();
  const { site } = useSite();
  const { user, ready, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [location.pathname]);
  if (!ready) return <Spinner />;
  if (!user) return <Navigate to={`${appPath('login', lang as Lang)}?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (!CMS_ROLES.includes(user.role) && user.role !== 'consultant') return (
    <div data-testid="admin-forbidden" className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="h2">{t('errors.forbidden')}</h1>
      <Link to={appPath('dashboard', lang as Lang)} className="btn-orange">{t('nav.my_account')}</Link>
    </div>
  );
  const logo = site?.settings?.branding?.logo;
  return (
    <div className="min-h-screen bg-slate-50 font-body" data-testid="admin-app">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-ev-navy text-slate-200 flex flex-col transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <Link to={`/${lang}/admin`} className="flex items-center gap-2 px-5 h-16 border-b border-white/10">
          {logo && <span className="bg-white rounded-lg px-2 py-1"><img src={mediaUrl(logo)} alt="Eduvia" className="h-6 w-auto" /></span>}
          <span className="text-xs font-bold uppercase tracking-widest text-ev-sky">CMS</span>
        </Link>
        <div className="flex-1 overflow-y-auto px-3 py-4"><Sidebar onNavigate={() => setOpen(false)} /></div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="lg:pl-64">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button className="lg:hidden" onClick={() => setOpen(!open)} data-testid="admin-menu-toggle" aria-label="menu">{open ? <X /> : <MenuIcon />}</button>
            <LayoutDashboard className="w-5 h-5 text-ev-blue hidden sm:block" /><span className="font-heading font-bold text-ev-blue hidden sm:block">{t('admin.title')}</span>
          </div>
          <div className="flex items-center gap-3">
            <LangSwitch />
            <a href={`/${lang}/`} target="_blank" rel="noopener noreferrer" className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-ev-blue" data-testid="admin-view-site"><ExternalLink className="w-4 h-4" />{t('admin.view_site')}</a>
            <span className="hidden md:block text-xs text-slate-500" data-testid="admin-user-info">{user.name} · {t(`records.v_${user.role}`)}</span>
            <button onClick={logout} className="btn-outline btn-sm" data-testid="admin-logout-button"><LogOut className="w-4 h-4" /><span className="hidden sm:inline">{t('auth.logout')}</span></button>
          </div>
        </header>
        <main className="px-4 sm:px-8 py-8 max-w-[1400px]">
          <Routes>
            <Route index element={user.role === 'consultant' ? <Navigate to={`/${lang}/admin/staff/applications`} replace /> : <Dashboard />} />
            {['admin', 'consultant'].includes(user.role) && <Route path="staff/applications" element={<StaffList />} />}
            {['admin', 'consultant'].includes(user.role) && <Route path="staff/applications/:id" element={<StaffDetail />} />}
            {user.role !== 'consultant' && <>
            <Route path="content/:type" element={<ItemList />} />
            <Route path="content/:type/:id" element={<ItemEditorRoute />} />
            <Route path="settings/:key" element={<KeyedEditor type="settings" />} />
            <Route path="menus/:key" element={<KeyedEditor type="menu" />} />
            <Route path="media" element={<MediaLibrary />} />
            </>}
            {user.role === 'admin' && <Route path="records/:name" element={<Records />} />}
            <Route path="*" element={<Navigate to={`/${lang}/admin`} replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
