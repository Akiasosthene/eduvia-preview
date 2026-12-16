import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import { ArrowLeft } from 'lucide-react';
import { api, mediaUrl } from '../lib/api';
import { useSite } from '../lib/site';
import { fmtDate } from '../lib/format';
import { resolveTarget } from '../lib/routes';
import Seo from '../components/public/Seo';
import { Spinner } from '../components/ui-kit';
import { NotFound } from './PageView';

export default function BlogPostPage() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const { site, lang, setAlternates } = useSite();
  const [p, setP] = useState<any>(undefined);
  useEffect(() => {
    setP(undefined);
    api.get(`/public/blog/${slug}`, { params: { lang } }).then((r) => {
      setP(r.data);
      const a = r.data.alternates || {};
      setAlternates({ fr: a.fr ? `/fr/blog/${a.fr}` : '', en: a.en ? `/en/blog/${a.en}` : '' });
    }).catch(() => setP(null));
    window.scrollTo(0, 0);
    return () => setAlternates(null);
  }, [slug, lang, setAlternates]);
  if (p === undefined) return <Spinner />;
  if (p === null) return <NotFound />;
  const a = p.alternates || {};
  return (
    <article data-testid="blog-post" className="pt-32 pb-20">
      <Seo title={p.title} description={p.excerpt} image={p.cover} alternates={{ fr: a.fr ? `/fr/blog/${a.fr}` : '', en: a.en ? `/en/blog/${a.en}` : '' }} />
      <div className="container-x max-w-3xl">
        <Link to={resolveTarget('page:blog', lang, site)} className="inline-flex items-center gap-1 text-sm font-semibold text-ev-blue mb-6"><ArrowLeft className="w-4 h-4" />{t('blog.back')}</Link>
        <p className="text-sm text-slate-400">{fmtDate(p.date, lang)} · {p.author}</p>
        <h1 data-testid="blog-post-title" className="font-heading text-3xl sm:text-4xl lg:text-5xl font-black text-ev-blue mt-2">{p.title}</h1>
        {p.cover && <img src={mediaUrl(p.cover)} alt={p.title} className="w-full aspect-[16/9] object-cover rounded-3xl mt-8 shadow-xl" />}
        <div className="prose-ev text-slate-600 mt-10"><ReactMarkdown>{p.body || ''}</ReactMarkdown></div>
      </div>
    </article>
  );
}
