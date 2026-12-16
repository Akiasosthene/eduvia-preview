export const fmtXof = (n?: number | null) =>
  n == null ? '' : `${Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;

export const fmtDateTime = (iso: string, lang: string) =>
  new Date(iso).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { timeZone: 'Africa/Abidjan', dateStyle: 'full', timeStyle: 'short' });

export const fmtTime = (iso: string, lang: string) =>
  new Date(iso).toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-GB', { timeZone: 'Africa/Abidjan', hour: '2-digit', minute: '2-digit' });

export const fmtDay = (d: string, lang: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export const fmtDate = (d: string, lang: string) =>
  d ? new Date(d.length === 10 ? `${d}T12:00:00Z` : d).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'medium' }) : '';
