import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, mediaUrl } from './api';
import { Lang } from './routes';

type SiteCtx = {
  site: any; lang: Lang;
  alternates: Record<string, string> | null;
  setAlternates: (a: Record<string, string> | null) => void;
};
const Ctx = createContext<SiteCtx>(null as any);

const hexToRgb = (hex: string) => {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || '');
  return m ? `${parseInt(m[1], 16)} ${parseInt(m[2], 16)} ${parseInt(m[3], 16)}` : null;
};

function applyBranding(b: any) {
  if (!b) return;
  const root = document.documentElement.style;
  [['--c-primary', b.color_primary], ['--c-secondary', b.color_secondary], ['--c-accent', b.color_accent]].forEach(([k, v]) => {
    const rgb = hexToRgb(v);
    if (rgb) root.setProperty(k, rgb);
  });
  const fonts = [b.font_heading, b.font_body].filter(Boolean);
  if (fonts.length) {
    const href = `https://fonts.googleapis.com/css2?${fonts.map((f: string) => `family=${f.replace(/ /g, '+')}:wght@400;500;600;700;800;900`).join('&')}&display=swap`;
    let link = document.getElementById('brand-fonts') as HTMLLinkElement;
    if (!link) { link = document.createElement('link'); link.id = 'brand-fonts'; link.rel = 'stylesheet'; document.head.appendChild(link); }
    if (link.href !== href) link.href = href;
    root.setProperty('--font-heading', `'${b.font_heading || 'Montserrat'}', sans-serif`);
    root.setProperty('--font-body', `'${b.font_body || 'Plus Jakarta Sans'}', sans-serif`);
  }
  if (b.favicon) {
    let icon = document.querySelector("link[rel='icon']") as HTMLLinkElement;
    if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.appendChild(icon); }
    icon.href = mediaUrl(b.favicon);
  }
}

export function SiteProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const [site, setSite] = useState<any>(null);
  const [alternates, setAlternates] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    api.get('/public/bootstrap', { params: { lang } }).then((r) => { setSite(r.data); applyBranding(r.data.settings?.branding); });
  }, [lang]);
  return <Ctx.Provider value={{ site, lang, alternates, setAlternates }}>{children}</Ctx.Provider>;
}

export const useSite = () => useContext(Ctx);
