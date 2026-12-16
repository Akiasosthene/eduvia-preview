import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown, Quote, Star } from 'lucide-react';
import { api, mediaUrl } from '../../lib/api';
import { useSite } from '../../lib/site';
import { fmtDate } from '../../lib/format';
import { Icon, Reveal, SectionHead } from '../ui-kit';

export function useItems(type: string) {
  const { lang } = useSite();
  const [items, setItems] = useState<any[] | null>(null);
  useEffect(() => { api.get(`/public/items/${type}`, { params: { lang } }).then((r) => setItems(r.data)); }, [type, lang]);
  return items || [];
}

export function DestinationCard({ d, i }: any) {
  const { t } = useTranslation();
  const { lang } = useSite();
  return (
    <Reveal delay={i * 90}>
      <Link to={`/${lang}/destinations/${d.slug}`} data-testid={`destination-card-${d.slug}`} className="group relative block h-96 rounded-2xl overflow-hidden shadow-lg hover:-translate-y-2 hover:shadow-2xl transition-[transform,box-shadow] duration-300">
        <img src={mediaUrl(d.image)} alt={d.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
        <div className="absolute inset-0 bg-gradient-to-t from-ev-navy via-ev-navy/40 to-transparent" />
        {d.country_code && <span className="absolute top-4 right-4 bg-white/90 backdrop-blur-md text-xs font-bold px-3 py-1 rounded-full text-slate-800">{d.country_code}</span>}
        <div className="absolute inset-x-0 bottom-0 p-6 text-white">
          {d.tagline && <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-ev-sky bg-black/40 backdrop-blur-md px-2.5 py-0.5 rounded-md mb-2">{d.tagline}</span>}
          <h3 className="font-heading text-2xl font-black">{d.name}</h3>
          <p className="mt-2 text-sm text-slate-200 line-clamp-2">{d.summary}</p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-ev-orange group-hover:gap-3 transition-[gap]">{t('common.discover')}<ArrowRight className="w-4 h-4" /></span>
        </div>
      </Link>
    </Reveal>
  );
}

export function Destinations({ d }: any) {
  const items = useItems('destination');
  return (
    <section data-testid="section-destinations" className="py-16 md:py-24">
      <div className="container-x">
        <SectionHead eyebrow={d.eyebrow} title={d.title} subtitle={d.subtitle} />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{items.map((x, i) => <DestinationCard key={x.id} d={x} i={i} />)}</div>
      </div>
    </section>
  );
}

export function Services({ d }: any) {
  const items = useItems('service');
  return (
    <section data-testid="section-services" className="py-16 md:py-24 bg-gradient-to-b from-sky-50/60 to-white">
      <div className="container-x">
        <SectionHead eyebrow={d.eyebrow} title={d.title} subtitle={d.subtitle} />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((s, i) => (
            <Reveal key={s.id} delay={i * 80}>
              <div data-testid={`service-card-${i}`} className="card p-7 h-full group hover:-translate-y-1.5 hover:shadow-[0_20px_40px_-12px_rgba(245,124,32,0.18)] transition-[transform,box-shadow] duration-300">
                {s.image && <img src={mediaUrl(s.image)} alt={s.title} loading="lazy" className="w-full h-40 object-cover rounded-xl mb-5" />}
                <div className="w-12 h-12 rounded-2xl bg-ev-orange/10 text-ev-orange flex items-center justify-center mb-5 group-hover:bg-ev-blue group-hover:text-white transition-colors"><Icon name={s.icon} /></div>
                <h3 className="font-heading text-lg font-bold text-ev-blue mb-2">{s.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{s.description}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Testimonials({ d }: any) {
  const items = useItems('testimonial');
  return (
    <section data-testid="section-testimonials" className="py-16 md:py-24 bg-ev-navy text-white">
      <div className="container-x">
        <SectionHead eyebrow={d.eyebrow} title={d.title} subtitle={d.subtitle} light />
        <div className="grid gap-6 md:grid-cols-3">
          {items.map((x, i) => (
            <Reveal key={x.id} delay={i * 100}>
              <figure className="h-full rounded-2xl bg-white/5 border border-white/10 p-7 backdrop-blur-sm">
                <Quote className="w-8 h-8 text-ev-orange mb-4" />
                <blockquote className="text-slate-200 leading-relaxed">{x.quote}</blockquote>
                <div className="flex gap-0.5 mt-5">{Array.from({ length: Number(x.rating) || 0 }).map((_, k) => <Star key={k} className="w-4 h-4 fill-ev-orange text-ev-orange" />)}</div>
                <figcaption className="mt-4 flex items-center gap-3">
                  {x.photo ? <img src={mediaUrl(x.photo)} alt={x.name} className="w-10 h-10 rounded-full object-cover" loading="lazy" /> : <span className="w-10 h-10 rounded-full bg-ev-sky/20 text-ev-sky font-bold flex items-center justify-center">{(x.name || '?')[0]}</span>}
                  <div><div className="font-bold text-white">{x.name}</div><div className="text-xs text-slate-400">{x.role}</div></div>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq({ d }: any) {
  const all = useItems('faq');
  const items = Number(d.limit) > 0 ? all.slice(0, Number(d.limit)) : all;
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section data-testid="section-faq" className="py-16 md:py-24">
      <div className="container-x grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <SectionHead eyebrow={d.eyebrow} title={d.title} subtitle={d.subtitle} />
        <div className="space-y-3">
          {items.map((f, i) => (
            <div key={f.id} className="card overflow-hidden">
              <button data-testid={`faq-item-${i}`} onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center justify-between gap-4 text-left px-6 py-5 font-semibold text-ev-blue">
                {f.question}<ChevronDown className={`w-5 h-5 shrink-0 transition-transform ${open === i ? 'rotate-180' : ''}`} />
              </button>
              {open === i && <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed animate-rise">{f.answer}</div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PostCard({ p, i }: any) {
  const { lang } = useSite();
  return (
    <Reveal delay={i * 80}>
      <Link to={`/${lang}/blog/${p.slug}`} data-testid={`blog-card-${p.slug}`} className="card overflow-hidden group block h-full hover:-translate-y-1.5 transition-transform duration-300">
        {p.cover && <img src={mediaUrl(p.cover)} alt={p.title} loading="lazy" className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-500" />}
        <div className="p-6">
          <p className="text-xs text-slate-400 mb-2">{fmtDate(p.date, lang)}</p>
          <h3 className="font-heading text-lg font-bold text-ev-blue group-hover:text-ev-orange transition-colors">{p.title}</h3>
          <p className="text-sm text-slate-500 mt-2 line-clamp-3">{p.excerpt}</p>
        </div>
      </Link>
    </Reveal>
  );
}

export function BlogTeaser({ d }: any) {
  const { lang } = useSite();
  const [posts, setPosts] = useState<any[]>([]);
  useEffect(() => { api.get('/public/blog', { params: { lang, per_page: Number(d.limit) || 3 } }).then((r) => setPosts(r.data.items)); }, [lang, d.limit]);
  return (
    <section data-testid="section-blog-teaser" className="py-16 md:py-24 bg-slate-50">
      <div className="container-x">
        <SectionHead eyebrow={d.eyebrow} title={d.title} />
        <div className="grid gap-6 md:grid-cols-3">{posts.map((p, i) => <PostCard key={p.id} p={p} i={i} />)}</div>
      </div>
    </section>
  );
}

export function BlogList({ d }: any) {
  const { t } = useTranslation();
  const { lang } = useSite();
  const cats = useItems('blog_category');
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const page = Number(params.get('page') || 1);
  const [data, setData] = useState<any>({ items: [], pages: 1 });
  useEffect(() => { api.get('/public/blog', { params: { lang, category, page, per_page: 6 } }).then((r) => setData(r.data)); }, [lang, category, page]);
  const set = (c: string, p = 1) => setParams(c ? { category: c, page: String(p) } : { page: String(p) });
  return (
    <section data-testid="section-blog-list" className="py-16 md:py-20">
      <div className="container-x">
        <SectionHead title={d.title} />
        <div className="flex flex-wrap gap-2 mb-8">
          <button data-testid="blog-filter-all" onClick={() => set('')} className={`btn-sm btn ${!category ? 'bg-ev-blue text-white' : 'bg-slate-100 text-slate-600'}`}>{t('blog.all')}</button>
          {cats.map((c) => <button key={c.id} data-testid={`blog-filter-${c.slug}`} onClick={() => set(c.id)} className={`btn-sm btn ${category === c.id ? 'bg-ev-blue text-white' : 'bg-slate-100 text-slate-600'}`}>{c.name}</button>)}
        </div>
        {data.items.length === 0 ? <p className="text-slate-500" data-testid="blog-empty">{t('blog.empty')}</p> :
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{data.items.map((p: any, i: number) => <PostCard key={p.id} p={p} i={i} />)}</div>}
        {data.pages > 1 && (
          <div className="flex justify-center gap-2 mt-10" data-testid="blog-pagination">
            {Array.from({ length: data.pages }).map((_, i) => <button key={i} data-testid={`blog-page-${i + 1}`} onClick={() => set(category, i + 1)} className={`w-10 h-10 rounded-full font-bold text-sm ${page === i + 1 ? 'bg-ev-orange text-white' : 'bg-slate-100'}`}>{i + 1}</button>)}
          </div>
        )}
      </div>
    </section>
  );
}

function InfoGrid({ d, type, testid }: any) {
  const { t } = useTranslation();
  const items = useItems(type);
  return (
    <section data-testid={testid} className="py-16 md:py-20 odd:bg-slate-50">
      <div className="container-x">
        <SectionHead title={d.title} subtitle={d.subtitle} />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((x, i) => (
            <Reveal key={x.id} delay={i * 70}>
              <div className="card p-6 h-full">
                {x.image && <img src={mediaUrl(x.image)} alt={x.name} loading="lazy" className="w-full h-36 object-cover rounded-xl mb-4" />}
                <div className="flex items-center gap-2 text-xs font-bold text-ev-orange uppercase tracking-wider mb-2"><Icon name={type === 'scholarship' ? 'Award' : 'Building2'} className="w-4 h-4" />{[x.country, x.city, x.level].filter(Boolean).join(' · ')}</div>
                <h3 className="font-heading font-bold text-ev-blue">{x.name || x.title}</h3>
                <p className="text-sm text-slate-500 mt-2">{x.description}</p>
                {(x.link || x.website) && <a href={x.link || x.website} target="_blank" rel="noopener noreferrer" className="inline-block mt-3 text-sm font-semibold text-ev-blue underline">{t('common.learn_more')}</a>}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export const Scholarships = ({ d }: any) => <InfoGrid d={d} type="scholarship" testid="section-scholarships" />;
export const Universities = ({ d }: any) => <InfoGrid d={d} type="university" testid="section-universities" />;
