export type Lang = 'fr' | 'en';
export const LANGS: Lang[] = ['fr', 'en'];

export const APP_SLUGS: Record<string, Record<Lang, string>> = {
  login: { fr: 'connexion', en: 'login' },
  register: { fr: 'inscription', en: 'register' },
  dashboard: { fr: 'espace-client', en: 'client-area' },
  admin: { fr: 'admin', en: 'admin' },
  reset: { fr: 'reinitialiser-mot-de-passe', en: 'reset-password' },
};

export const appPath = (name: string, lang: Lang) => `/${lang}/${APP_SLUGS[name][lang]}`;

export function pagePath(page: any, lang: Lang) {
  const slug = page?.slugs?.[lang] ?? page?.slug ?? '';
  return slug ? `/${lang}/${slug}` : `/${lang}/`;
}

/** Resolve a CMS link target (page:key, destination:id, route:name, URL) to an href. */
export function resolveTarget(target: string, lang: Lang, site: any): string {
  if (!target) return '#';
  if (/^(https?:|mailto:|tel:|\/)/.test(target)) return target;
  const [kind, ref] = target.split(':');
  if (kind === 'page') {
    const p = site?.pages?.find((x: any) => x.key === ref || x.id === ref);
    return p ? pagePath(p, lang) : `/${lang}/`;
  }
  if (kind === 'destination') {
    const d = site?.destinations?.find((x: any) => x.id === ref);
    return d ? `/${lang}/destinations/${d.slug}` : `/${lang}/`;
  }
  if (kind === 'route' && APP_SLUGS[ref]) return appPath(ref, lang);
  return '#';
}

export function swapLangPath(pathname: string, to: Lang) {
  const parts = pathname.split('/');
  const name = Object.keys(APP_SLUGS).find((k) => LANGS.some((l) => APP_SLUGS[k][l] === parts[2]));
  parts[1] = to;
  if (name) parts[2] = APP_SLUGS[name][to];
  return parts.join('/') || `/${to}/`;
}
