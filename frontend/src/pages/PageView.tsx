import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useSite } from '../lib/site';
import Sections from '../components/sections';
import Seo from '../components/public/Seo';
import { Spinner } from '../components/ui-kit';

export function NotFound() {
  const { t } = useTranslation();
  const { lang } = useSite();
  return (
    <div data-testid="not-found" className="container-x pt-40 pb-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="h2 mt-3">{t('common.not_found')}</h1>
      <Link to={`/${lang}/`} className="btn-orange mt-8">{t('common.back_home')}</Link>
    </div>
  );
}

export default function PageView() {
  const params = useParams();
  const slug = (params['*'] || '').replace(/\/$/, '');
  const { lang, setAlternates } = useSite();
  const [page, setPage] = useState<any>(undefined);
  useEffect(() => {
    setPage(undefined);
    api.get('/public/page', { params: { slug, lang } })
      .then((r) => {
        setPage(r.data);
        const a = r.data.alternates || {};
        setAlternates({ fr: a.fr != null ? `/fr/${a.fr}` : '', en: a.en != null ? `/en/${a.en}` : '' });
      })
      .catch(() => { setPage(null); setAlternates(null); });
    window.scrollTo(0, 0);
    return () => setAlternates(null);
  }, [slug, lang, setAlternates]);
  if (page === undefined) return <Spinner />;
  if (page === null) return <NotFound />;
  const alt = page.alternates || {};
  const first = (page.sections || []).find((s: any) => !s.hidden);
  const needsTitle = !first || (first.type !== 'hero' && !(first.type === 'rich_text' && first.data?.title));
  return (
    <div data-testid={`page-${page.system_key || page.slug || 'home'}`}>
      <Seo title={page.system_key === 'home' ? undefined : page.seo_title || page.title} description={page.seo_description}
           alternates={{ fr: alt.fr != null ? `/fr/${alt.fr}` : '', en: alt.en != null ? `/en/${alt.en}` : '' }} />
      {needsTitle && <div className="container-x pt-32 md:pt-40"><h1 data-testid="page-title" className="font-heading text-3xl sm:text-4xl lg:text-5xl font-black text-ev-blue">{page.title}</h1></div>}
      <Sections sections={page.sections} />
    </div>
  );
}
