import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Info, ShieldAlert } from 'lucide-react';
import { api, mediaUrl } from '../../lib/api';
import { useSite } from '../../lib/site';
import { fmtXof } from '../../lib/format';
import { resolveTarget } from '../../lib/routes';
import { Reveal, SectionHead } from '../ui-kit';

export function FeeNotice() {
  const { site } = useSite();
  const text = site?.settings?.footer?.fee_notice;
  if (!text) return null;
  return <p data-testid="fee-disclaimer" className="flex items-start gap-2 text-xs text-slate-500 bg-sky-50 border border-sky-100 rounded-xl p-4"><Info className="w-4 h-4 text-ev-blue shrink-0 mt-0.5" />{text}</p>;
}

export function AuthorizedNotice({ className = '' }) {
  const { site } = useSite();
  return <span className={`inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 ${className}`} data-testid="authorized-notice"><ShieldAlert className="w-3 h-3" />{site?.settings?.footer?.authorized_notice}</span>;
}

function PriceCard({ d, plans, i }: any) {
  const { t } = useTranslation();
  const { site, lang } = useSite();
  const quoteHref = `${resolveTarget('page:quote', lang, site)}?destination=${d.id}`;
  const onQuote = d.pricing_mode === 'quote';
  const price = d.promo_price ?? d.from_price;
  const multi = plans.filter((p: any) => Number(p.count) > 1);
  return (
    <Reveal delay={i * 90}>
      <div data-testid={`pricing-card-${d.slug}`} className="card overflow-hidden h-full flex flex-col hover:-translate-y-1.5 transition-transform duration-300">
        <div className="relative h-32">
          <img src={mediaUrl(d.image)} alt={d.name} loading="lazy" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ev-navy/90 to-transparent" />
          <h3 className="absolute bottom-3 left-5 font-heading text-2xl font-black text-white">{d.name}</h3>
        </div>
        <div className="p-6 flex-1 flex flex-col">
          {onQuote ? (
            <div className="mb-4"><p className="text-xs text-slate-400 uppercase font-bold tracking-wider">{t('pricing.price')}</p><p data-testid={`pricing-on-quote-${d.slug}`} className="font-heading text-xl font-black text-ev-blue mt-1">{t('pricing.on_quote')}</p></div>
          ) : (
            <div className="mb-4">
              <p className="text-xs text-slate-400 uppercase font-bold tracking-wider">{t('pricing.from')}</p>
              {d.promo_price != null && <p className="text-sm text-slate-400 line-through">{fmtXof(d.from_price)}</p>}
              <p data-testid={`pricing-price-${d.slug}`} className="font-heading text-3xl font-black text-ev-blue">{fmtXof(price)}</p>
              {(d.promotions || []).map((p: any) => <span key={p.id} className="inline-block mt-1 text-xs font-bold text-white bg-ev-orange rounded-full px-2.5 py-0.5">{p.name}</span>)}
              {multi.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{multi.map((p: any) => <span key={p.id} className="inline-block bg-sky-50 border border-sky-200 text-ev-blue text-xs font-bold px-3 py-1 rounded-full">{t('pricing.installment_tag', { count: p.count, amount: fmtXof(Math.ceil(price / p.count)) })}</span>)}</div>}
            </div>
          )}
          <ul className="space-y-2 text-sm text-slate-600 flex-1">{(d.services || []).map((s: string, k: number) => <li key={k} className="flex gap-2"><Check className="w-4 h-4 text-ev-sky shrink-0 mt-0.5" />{s}</li>)}</ul>
          <Link to={quoteHref} data-testid={`pricing-cta-${d.slug}`} className={`${onQuote ? 'btn-orange' : 'btn-blue'} mt-6 w-full`}>{onQuote ? t('pricing.request_quote') : t('pricing.get_quote')}</Link>
        </div>
      </div>
    </Reveal>
  );
}

export function Pricing({ d }: any) {
  const { t } = useTranslation();
  const { lang } = useSite();
  const [data, setData] = useState<any>(null);
  useEffect(() => { api.get('/public/pricing', { params: { lang } }).then((r) => setData(r.data)); }, [lang]);
  if (!data) return null;
  return (
    <section data-testid="section-pricing" className="py-16 md:py-24">
      <div className="container-x">
        <SectionHead eyebrow={d.eyebrow} title={d.title} subtitle={d.subtitle} />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{data.destinations.map((x: any, i: number) => <PriceCard key={x.id} d={x} plans={data.installments} i={i} />)}</div>
        {d.show_packages && data.packages.length > 0 && (
          <div className="mt-16">
            <h3 className="font-heading text-2xl font-extrabold text-ev-blue mb-6">{t('pricing.packages')}</h3>
            <div className="grid gap-6 md:grid-cols-2">
              {data.packages.map((p: any) => (
                <div key={p.id} data-testid={`package-card-${p.id}`} className={`relative card p-7 ${p.featured ? 'ring-2 ring-ev-orange' : ''}`}>
                  {p.featured && <span className="absolute -top-3.5 left-7 bg-ev-orange text-white text-xs font-extrabold uppercase px-3 py-1 rounded-full tracking-wider">{t('pricing.popular')}</span>}
                  <div className="flex items-baseline justify-between gap-4"><h4 className="font-heading text-xl font-black text-ev-blue">{p.name}</h4><span className="font-bold text-ev-orange">{Number(p.extra) ? `+ ${fmtXof(p.extra)}` : t('pricing.base_price')}</span></div>
                  <p className="text-sm text-slate-500 mt-2">{p.description}</p>
                  <ul className="mt-4 space-y-2 text-sm">{(p.features || []).map((f: any, k: number) => <li key={k} className="flex gap-2"><Check className="w-4 h-4 text-ev-sky mt-0.5" />{f.text}</li>)}</ul>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="mt-10"><FeeNotice /></div>
      </div>
    </section>
  );
}
