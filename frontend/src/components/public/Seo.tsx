import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useSite } from '../../lib/site';
import { mediaUrl } from '../../lib/api';

/** Localized title/meta + hreflang alternates (fr, en, x-default). */
export default function Seo({ title, description, image, alternates }: { title?: string; description?: string; image?: string; alternates?: Record<string, string> | null }) {
  const { site, lang } = useSite();
  const seo = site?.settings?.seo || {};
  const siteName = site?.settings?.branding?.site_name || 'Eduvia';
  const fullTitle = title ? `${title} | ${siteName}` : seo.default_title || siteName;
  const desc = description || seo.default_description || '';
  const origin = window.location.origin;
  const alt = alternates || {};
  return (
    <Helmet>
      <html lang={lang} />
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      {(image || seo.og_image) && <meta property="og:image" content={mediaUrl(image || seo.og_image)} />}
      <link rel="canonical" href={origin + window.location.pathname} />
      {alt.fr && <link rel="alternate" hrefLang="fr" href={origin + alt.fr} />}
      {alt.en && <link rel="alternate" hrefLang="en" href={origin + alt.en} />}
      {(alt.fr || alt.en) && <link rel="alternate" hrefLang="x-default" href={origin + (alt.fr || alt.en)} />}
    </Helmet>
  );
}
