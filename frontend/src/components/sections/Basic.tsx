import React from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { ArrowRight } from 'lucide-react';
import { useSite } from '../../lib/site';
import { mediaUrl } from '../../lib/api';
import { resolveTarget } from '../../lib/routes';
import { Icon, Reveal, SectionHead } from '../ui-kit';

export function CtaLink({ label, target, variant = 'btn-orange', testid }: any) {
  const { site, lang } = useSite();
  if (!label || !target) return null;
  const href = resolveTarget(target, lang, site);
  const cls = `${variant}`;
  if (/^https?:/.test(href)) return <a data-testid={testid} href={href} className={cls} target="_blank" rel="noopener noreferrer">{label}</a>;
  return <Link data-testid={testid} to={href} className={cls}>{label}{variant === 'btn-orange' && <ArrowRight className="w-4 h-4" />}</Link>;
}

export function Hero({ d }: any) {
  const home = d.variant === 'home';
  return (
    <section data-testid="section-hero" className={`relative overflow-hidden bg-ev-navy text-white ${home ? 'pt-32 pb-20 md:pt-40 md:pb-28' : 'pt-32 pb-16 md:pt-40 md:pb-20'}`}>
      {d.image && <img src={mediaUrl(d.image)} alt="" fetchPriority="high" className={`absolute inset-0 w-full h-full object-cover ${home ? 'opacity-40' : 'opacity-30'}`} />}
      <div className="absolute inset-0 bg-gradient-to-r from-ev-navy via-ev-navy/85 to-ev-blue/40" />
      <div className="absolute inset-0 bg-[radial-gradient(rgb(var(--c-secondary))_1px,transparent_1px)] [background-size:26px_26px] opacity-[0.12]" />
      <div className="relative container-x">
        <div className="max-w-3xl animate-rise">
          {d.eyebrow && <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-bold text-ev-sky mb-6"><span className="w-1.5 h-1.5 rounded-full bg-ev-orange" />{d.eyebrow}</span>}
          <h1 data-testid="hero-title" className={`font-heading font-black leading-[1.08] tracking-tight ${home ? 'text-4xl sm:text-5xl lg:text-6xl' : 'text-3xl sm:text-4xl lg:text-5xl'}`}>{d.title}</h1>
          {d.subtitle && <p data-testid="hero-subtitle" className="mt-6 text-base md:text-lg text-sky-100/90 max-w-2xl leading-relaxed">{d.subtitle}</p>}
          {(d.cta1_label || d.cta2_label) && (
            <div className="mt-9 flex flex-wrap gap-3">
              <CtaLink label={d.cta1_label} target={d.cta1_target} testid="hero-cta-primary" />
              <CtaLink label={d.cta2_label} target={d.cta2_target} variant="btn-ghost" testid="hero-cta-secondary" />
            </div>
          )}
        </div>
        {home && d.stats?.length > 0 && (
          <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white/10 backdrop-blur-md rounded-2xl p-5 sm:p-6 border border-white/15 max-w-4xl animate-rise" style={{ animationDelay: '200ms' }}>
            {d.stats.map((s: any, i: number) => (
              <div key={i}><div className="font-heading text-2xl sm:text-3xl font-black text-white">{s.value}</div><div className="text-xs sm:text-sm text-sky-100/80">{s.label}</div></div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function RichText({ d }: any) {
  return (
    <section data-testid="section-rich-text" className="py-16 md:py-24">
      <div className="container-x max-w-3xl">
        {d.title && <h1 className="font-heading text-3xl sm:text-4xl font-black text-ev-blue mb-8 pt-16">{d.title}</h1>}
        <div className="prose-ev text-slate-600"><ReactMarkdown>{d.body || ''}</ReactMarkdown></div>
      </div>
    </section>
  );
}

export function ImageText({ d }: any) {
  const left = d.image_side === 'left';
  return (
    <section data-testid="section-image-text" className="py-16 md:py-24">
      <div className="container-x grid gap-10 lg:gap-16 lg:grid-cols-2 items-center">
        <Reveal className={left ? 'lg:order-1' : 'lg:order-2'}>
          {d.image && <div className="relative"><div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-ev-sky/30 to-ev-orange/20 rotate-2" /><img src={mediaUrl(d.image)} alt={d.title || ''} loading="lazy" className="relative w-full aspect-[4/3] object-cover rounded-3xl shadow-xl" /></div>}
        </Reveal>
        <Reveal delay={120} className={left ? 'lg:order-2' : 'lg:order-1'}>
          {d.eyebrow && <p className="eyebrow mb-3">{d.eyebrow}</p>}
          {d.title && <h2 className="h2 mb-6">{d.title}</h2>}
          <div className="prose-ev text-slate-600"><ReactMarkdown>{d.body || ''}</ReactMarkdown></div>
          <div className="mt-6"><CtaLink label={d.cta_label} target={d.cta_target} testid="image-text-cta" /></div>
        </Reveal>
      </div>
    </section>
  );
}

export function Cards({ d }: any) {
  const items = d.items || [];
  return (
    <section data-testid="section-cards" className="py-16 md:py-24 bg-slate-50">
      <div className="container-x">
        <SectionHead eyebrow={d.eyebrow} title={d.title} subtitle={d.subtitle} />
        <div className={`grid gap-6 sm:grid-cols-2 ${items.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          {items.map((it: any, i: number) => (
            <Reveal key={i} delay={i * 90}>
              <div className="card p-7 h-full group hover:-translate-y-1.5 transition-transform duration-300">
                <div className="w-12 h-12 rounded-2xl bg-ev-blue/10 text-ev-blue flex items-center justify-center mb-5 group-hover:bg-ev-orange group-hover:text-white transition-colors"><Icon name={it.icon} /></div>
                <h3 className="font-heading text-lg font-bold text-ev-blue mb-2">{it.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{it.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cta({ d }: any) {
  return (
    <section data-testid="section-cta" className="py-16 md:py-20">
      <div className="container-x">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-ev-blue px-6 py-12 sm:px-12 md:py-16 text-white">
            <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-ev-sky/30 blur-2xl" />
            <div className="absolute -left-10 -bottom-24 w-72 h-72 rounded-full bg-ev-orange/30 blur-2xl" />
            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl">
                <h2 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-black">{d.title}</h2>
                {d.text && <p className="mt-3 text-sky-100">{d.text}</p>}
              </div>
              <div className="flex flex-wrap gap-3">
                <CtaLink label={d.cta1_label} target={d.cta1_target} testid="cta-primary" />
                <CtaLink label={d.cta2_label} target={d.cta2_target} variant="btn-ghost" testid="cta-secondary" />
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const embedUrl = (url: string) => {
  const yt = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/.exec(url || '');
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = /vimeo\.com\/(\d+)/.exec(url || '');
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
};

export function Video({ d }: any) {
  const embed = embedUrl(d.url);
  return (
    <section data-testid="section-video" className="py-16 md:py-24">
      <div className="container-x max-w-5xl">
        <SectionHead title={d.title} />
        <div className="aspect-video rounded-3xl overflow-hidden shadow-xl bg-ev-navy">
          {embed ? <iframe src={embed} title={d.title || 'video'} className="w-full h-full" allowFullScreen loading="lazy" /> : d.url ? <video src={mediaUrl(d.url)} controls className="w-full h-full" /> : null}
        </div>
      </div>
    </section>
  );
}

export function Gallery({ d }: any) {
  return (
    <section data-testid="section-gallery" className="py-16 md:py-24">
      <div className="container-x">
        <SectionHead title={d.title} />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {(d.images || []).map((im: any, i: number) => (
            <Reveal key={i} delay={i * 60}>
              <figure className="group overflow-hidden rounded-2xl">
                <img src={mediaUrl(im.image)} alt={im.caption || ''} loading="lazy" className="w-full aspect-square object-cover group-hover:scale-105 transition-transform duration-500" />
                {im.caption && <figcaption className="text-xs text-slate-500 mt-2">{im.caption}</figcaption>}
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
