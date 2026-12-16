import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { api, mediaUrl } from '../lib/api';
import { useSite } from '../lib/site';
import { fmtXof } from '../lib/format';
import { resolveTarget } from '../lib/routes';
import Sections from '../components/sections';
import Seo from '../components/public/Seo';
import { Reveal, Spinner } from '../components/ui-kit';
import { AuthorizedNotice, FeeNotice } from '../components/sections/Pricing';
import { NotFound } from './PageView';

export default function DestinationPage() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const { site, lang, setAlternates } = useSite();
  const [d, setD] = useState<any>(undefined);
  useEffect(() => {
    setD(undefined);
    api.get(`/public/destination/${slug}`, { params: { lang } }).then((r) => {
      setD(r.data);
      const a = r.data.alternates || {};
      setAlternates({ fr: a.fr ? `/fr/destinations/${a.fr}` : '', en: a.en ? `/en/destinations/${a.en}` : '' });
    }).catch(() => setD(null));
    window.scrollTo(0, 0);
    return () => setAlternates(null);
  }, [slug, lang, setAlternates]);
  if (d === undefined) return <Spinner />;
  if (d === null) return <NotFound />;
  const a = d.alternates || {};
  const quoteHref = `${resolveTarget('page:quote', lang, site)}?destination=${d.id}`;
  return (
    <div data-testid={`destination-page-${d.slug}`}>
      <Seo title={d.seo_title || d.name} description={d.seo_description || d.summary} image={d.image}
           alternates={{ fr: a.fr ? `/fr/destinations/${a.fr}` : '', en: a.en ? `/en/destinations/${a.en}` : '' }} />
      <section className="relative overflow-hidden bg-ev-navy text-white pt-32 pb-16 md:pt-40 md:pb-24">
        <img src={mediaUrl(d.image)} alt={d.name} fetchPriority="high" className="absolute inset-0 w-full h-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-ev-navy via-ev-navy/80 to-transparent" />
        <div className="relative container-x max-w-3xl mr-auto animate-rise">
          <p className="eyebrow mb-3">{d.tagline}</p>
          <h1 data-testid="destination-title" className="font-heading text-4xl sm:text-5xl lg:text-6xl font-black">{d.name}</h1>
          <p className="mt-5 text-sky-100 text-base md:text-lg">{d.summary}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={quoteHref} data-testid="destination-quote-cta" className="btn-orange">{d.pricing_mode === 'quote' ? t('pricing.request_quote') : t('pricing.get_quote')}</Link>
            <Link to={resolveTarget('page:booking', lang, site)} data-testid="destination-book-cta" className="btn-ghost">{t('nav.book_call')}</Link>
          </div>
        </div>
      </section>
      <section className="py-16 md:py-24">
        <div className="container-x grid gap-10 lg:grid-cols-[1.6fr_1fr] items-start">
          <div>
            <p className="eyebrow mb-3">{t('destination.services_eyebrow')}</p>
            <h2 className="h2 mb-8">{t('destination.services_title', { name: d.name })}</h2>
            <div className="grid sm:grid-cols-2 gap-4" data-testid="destination-services">
              {(d.services || []).map((s: any, i: number) => (
                <Reveal key={i} delay={i * 60}>
                  <div data-testid={`destination-service-${i}`} className="card p-5 h-full">
                    <div className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-ev-orange shrink-0 mt-0.5" /><div>
                      <h3 className="font-bold text-ev-blue">{s.title}</h3>
                      {s.description && <p className="text-sm text-slate-500 mt-1">{s.description}</p>}
                      {s.authorized && <AuthorizedNotice className="mt-2" />}
                    </div></div>
                  </div>
                </Reveal>
              ))}
            </div>
            {d.description && <div className="prose-ev text-slate-600 mt-10"><ReactMarkdown>{d.description}</ReactMarkdown></div>}
          </div>
          <aside className="lg:sticky lg:top-28 space-y-4">
            <div className="card p-7">
              <p className="text-xs uppercase font-bold tracking-wider text-slate-400">{d.pricing_mode === 'quote' ? t('pricing.price') : t('pricing.from')}</p>
              <p data-testid="destination-price" className="font-heading text-3xl font-black text-ev-blue mt-1">{d.pricing_mode === 'quote' ? t('pricing.on_quote') : fmtXof(d.price)}</p>
              <Link to={quoteHref} className="btn-orange w-full mt-5">{d.pricing_mode === 'quote' ? t('pricing.request_quote') : t('pricing.get_quote')}</Link>
            </div>
            <FeeNotice />
            <p data-testid="destination-disclaimer" className="flex gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4"><ShieldAlert className="w-4 h-4 shrink-0 text-ev-orange" />{site?.settings?.footer?.disclaimer}</p>
          </aside>
        </div>
      </section>
      <Sections sections={d.sections} />
    </div>
  );
}
