import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Menu, Phone, UserRound, X } from 'lucide-react';
import { useSite } from '../../lib/site';
import { useAuth, CMS_ROLES } from '../../lib/auth';
import { mediaUrl } from '../../lib/api';
import { appPath, resolveTarget } from '../../lib/routes';
import LangSwitch from './LangSwitch';

function NavItem({ item, i, onNavigate }: any) {
  const { site, lang } = useSite();
  const [open, setOpen] = useState(false);
  const href = resolveTarget(item.target, lang, site);
  const kids = item.children || [];
  const cls = ({ isActive }: any) => `px-3 py-1.5 rounded-full transition-colors hover:text-ev-blue ${isActive && href !== '#' ? 'text-ev-blue bg-sky-50' : ''}`;
  if (!kids.length) return <NavLink end data-testid={`nav-link-${i}`} to={href} onClick={onNavigate} className={cls}>{item.label}</NavLink>;
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <div className="flex items-center">
        <NavLink data-testid={`nav-link-${i}`} to={href} onClick={onNavigate} className={cls}>{item.label}</NavLink>
        <button aria-label="submenu" data-testid={`nav-submenu-toggle-${i}`} onClick={() => setOpen(!open)} className="p-1 -ml-2"><ChevronDown className="w-3.5 h-3.5" /></button>
      </div>
      {open && (
        <div className="lg:absolute lg:top-full lg:left-0 lg:pt-3 z-50" data-testid={`nav-submenu-${i}`}>
          <div className="lg:min-w-[220px] lg:bg-white lg:rounded-2xl lg:shadow-2xl lg:border lg:border-slate-100 p-2 flex flex-col animate-rise">
            {kids.map((k: any, j: number) => (
              <Link key={j} data-testid={`nav-sublink-${i}-${j}`} to={resolveTarget(k.target, lang, site)} onClick={onNavigate} className="px-3 py-2 rounded-xl text-sm hover:bg-sky-50 hover:text-ev-blue">{k.label}</Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { t } = useTranslation();
  const { site, lang } = useSite();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const b = site?.settings?.branding || {};
  const items = site?.menus?.main || [];
  const account = user ? (CMS_ROLES.includes(user.role) ? `/${lang}/admin` : appPath('dashboard', lang)) : appPath('login', lang);
  const links = (onNavigate?: () => void) => items.map((it: any, i: number) => <NavItem key={i} item={it} i={i} onNavigate={onNavigate} />);
  return (
    <header className="fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-7xl" data-testid="site-navbar">
      <div className={`bg-white/90 backdrop-blur-xl border border-slate-200/80 rounded-full px-3 sm:px-5 py-2 flex items-center justify-between gap-3 transition-shadow duration-300 ${scrolled ? 'shadow-2xl' : 'shadow-lg'}`}>
        <Link to={`/${lang}/`} data-testid="navbar-logo" className="shrink-0">
          {b.logo ? <img src={mediaUrl(b.logo)} alt={b.site_name || 'Eduvia'} className="h-9 sm:h-11 w-auto object-contain" width={140} height={41} /> : <span className="font-heading font-black text-ev-blue text-xl">{b.site_name}</span>}
        </Link>
        <nav className="hidden lg:flex items-center gap-0.5 text-sm font-semibold text-slate-700">{links()}</nav>
        <div className="flex items-center gap-2">
          <div className="hidden sm:block"><LangSwitch /></div>
          <Link to={account} data-testid="navbar-account-link" aria-label={t('nav.account')} className="hidden sm:inline-flex w-9 h-9 items-center justify-center rounded-full bg-slate-100 text-ev-blue hover:bg-sky-100 transition-colors"><UserRound className="w-4 h-4" /></Link>
          <Link to={resolveTarget('page:booking', lang, site)} data-testid="navbar-cta-book" className="btn-orange btn-sm hidden md:inline-flex">{t('nav.book_call')}</Link>
          <button data-testid="mobile-menu-toggle" aria-label="menu" onClick={() => setOpen(!open)} className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-full bg-ev-blue text-white">
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div data-testid="mobile-menu" className="lg:hidden mt-2 bg-white rounded-3xl shadow-2xl border border-slate-100 p-4 flex flex-col gap-1 text-sm font-semibold max-h-[75vh] overflow-y-auto animate-rise">
          {links(() => setOpen(false))}
          <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-100">
            <LangSwitch />
            <Link to={account} className="text-ev-blue" data-testid="mobile-account-link">{user ? t('nav.my_account') : t('nav.login')}</Link>
          </div>
          <Link to={resolveTarget('page:booking', lang, site)} className="btn-orange mt-2">{t('nav.book_call')}</Link>
          {site?.settings?.contact?.phone && <a href={`tel:${site.settings.contact.phone.replace(/\s/g, '')}`} className="btn-outline mt-1"><Phone className="w-4 h-4" />{site.settings.contact.phone}</a>}
        </div>
      )}
    </header>
  );
}
