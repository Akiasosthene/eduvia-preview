import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, Mail, MapPin, MessageCircle, Phone, X } from 'lucide-react';
import { useSite } from '../../lib/site';
import { mediaUrl, isPreview, PREVIEW_KEY } from '../../lib/api';
import { resolveTarget } from '../../lib/routes';
import { Spinner } from '../ui-kit';
import Navbar from './Navbar';

function WhatsAppButton() {
  const { t } = useTranslation();
  const { site } = useSite();
  const num = site?.settings?.contact?.whatsapp_number;
  if (!num) return null;
  return (
    <a data-testid="whatsapp-float-button" href={`https://wa.me/${num}`} target="_blank" rel="noopener noreferrer" aria-label={t('common.whatsapp')}
       className="fixed bottom-4 right-3 sm:bottom-6 sm:right-6 z-40 bg-[#25D366] text-white w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-transform duration-200">
      <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.43 9.43 0 01-4.8-1.32l-.35-.2-3.57.93.95-3.48-.22-.36a9.4 9.4 0 01-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44a9.4 9.4 0 016.68 2.77 9.38 9.38 0 012.76 6.68c0 5.21-4.24 9.44-9.45 9.44zm8.04-17.48A11.3 11.3 0 0012.04.7C5.77.7.67 5.8.67 12.07c0 2 .52 3.96 1.52 5.68L.57 23.7l6.08-1.6a11.33 11.33 0 005.39 1.38h.01c6.26 0 11.37-5.1 11.37-11.37 0-3.04-1.18-5.9-3.34-8.04z" /></svg>
    </a>
  );
}

function PreviewBanner() {
  const { t } = useTranslation();
  const { site } = useSite();
  if (!isPreview() || !site?.preview) return null;
  const exit = () => { sessionStorage.removeItem(PREVIEW_KEY); window.location.href = window.location.pathname; };
  return (
    <div data-testid="preview-banner" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-amber-400 text-amber-950 rounded-full px-4 py-2 text-xs font-bold shadow-xl flex items-center gap-3">
      <Eye className="w-4 h-4" />{t('preview.banner')}
      <button data-testid="preview-exit-button" onClick={exit} className="inline-flex items-center gap-1 bg-amber-950 text-amber-100 rounded-full px-3 py-1"><X className="w-3 h-3" />{t('preview.exit')}</button>
    </div>
  );
}

function Footer() {
  const { t } = useTranslation();
  const { site, lang } = useSite();
  const s = site?.settings || {};
  const c = s.contact || {};
  const f = s.footer || {};
  const social = (s.social?.links || []).filter((l: any) => l.url);
  return (
    <footer data-testid="site-footer" className="bg-ev-navy text-slate-300 mt-0">
      <div className="container-x py-16 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-1">
          {s.branding?.logo && <div className="inline-block bg-white rounded-2xl px-4 py-3 mb-4"><img src={mediaUrl(s.branding.logo)} alt={s.branding.site_name} className="h-10 w-auto" loading="lazy" width={137} height={40} /></div>}
          <p className="text-sm leading-relaxed text-slate-400">{f.about}</p>
          <p className="mt-3 text-ev-orange font-heading font-bold text-sm">{s.branding?.slogan}</p>
        </div>
        <div>
          <h4 className="text-white font-bold mb-4">{t('footer.navigation')}</h4>
          <ul className="space-y-2 text-sm">
            {(site?.menus?.main || []).map((it: any, i: number) => <li key={i}><Link className="hover:text-ev-sky transition-colors" to={resolveTarget(it.target, lang, site)}>{it.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <h4 className="text-white font-bold mb-4">{t('footer.information')}</h4>
          <ul className="space-y-2 text-sm">
            {(site?.menus?.footer || []).map((it: any, i: number) => <li key={i}><Link data-testid={`footer-link-${i}`} className="hover:text-ev-sky transition-colors" to={resolveTarget(it.target, lang, site)}>{it.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <h4 className="text-white font-bold mb-4">{t('footer.contact')}</h4>
          <ul className="space-y-3 text-sm" data-testid="footer-contact">
            {c.phone && <li><a data-testid="footer-phone" href={`tel:${c.phone.replace(/\s/g, '')}`} className="flex items-center gap-2 hover:text-ev-sky"><Phone className="w-4 h-4 text-ev-sky" />{c.phone}</a></li>}
            {c.whatsapp && <li><a data-testid="footer-whatsapp" href={`https://wa.me/${c.whatsapp_number}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-ev-sky"><MessageCircle className="w-4 h-4 text-ev-sky" />{c.whatsapp}</a></li>}
            {c.email && <li><a data-testid="footer-email" href={`mailto:${c.email}`} className="flex items-center gap-2 hover:text-ev-sky"><Mail className="w-4 h-4 text-ev-sky" />{c.email}</a></li>}
            {c.address && <li data-testid="footer-address" className="flex items-start gap-2"><MapPin className="w-4 h-4 text-ev-sky mt-0.5" />{c.address}</li>}
            {c.hours && <li className="text-slate-400">{c.hours}</li>}
            {c.registration_number && <li data-testid="footer-registration" className="text-slate-400">{t('footer.registration')}: {c.registration_number}</li>}
          </ul>
          {social.length > 0 && <div className="flex flex-wrap gap-2 mt-4">{social.map((l: any, i: number) => <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" data-testid={`social-link-${i}`} className="px-3 py-1 rounded-full bg-white/10 text-xs hover:bg-white/20 capitalize">{l.network}</a>)}</div>}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x py-6 text-xs text-slate-400 leading-relaxed space-y-2">
          <p data-testid="footer-disclaimer">{f.disclaimer}</p>
          <p>{(f.copyright || '').replace('{year}', String(new Date().getFullYear()))}</p>
        </div>
      </div>
    </footer>
  );
}

export default function PublicLayout() {
  const { site } = useSite();
  if (!site) return <Spinner />;
  return (
    <div className="min-h-screen flex flex-col font-body">
      <Navbar />
      <main className="flex-1"><Outlet /></main>
      <Footer />
      <WhatsAppButton />
      <PreviewBanner />
    </div>
  );
}
