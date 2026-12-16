export type Kind = 'text' | 'textarea' | 'md' | 'number' | 'bool' | 'select' | 'image' | 'date' | 'color' | 'ref' | 'refs'
  | 'list' | 'target' | 'time' | 'icon' | 'slug' | 'font' | 'sections';
export type F = { n: string; k: Kind; i18n?: boolean; opts?: string[]; ref?: string; fields?: F[] };

const tx = (n: string): F => ({ n, k: 'text', i18n: true });
const ta = (n: string): F => ({ n, k: 'textarea', i18n: true });
const md = (n: string): F => ({ n, k: 'md', i18n: true });
const img = (n: string): F => ({ n, k: 'image' });
const num = (n: string): F => ({ n, k: 'number' });
const txt = (n: string): F => ({ n, k: 'text' });
const head = [tx('eyebrow'), tx('title'), ta('subtitle')];
const ctas = [tx('cta1_label'), { n: 'cta1_target', k: 'target' } as F, tx('cta2_label'), { n: 'cta2_target', k: 'target' } as F];
const seo = [tx('seo_title'), ta('seo_description')];

export const SECTION_FIELDS: Record<string, F[]> = {
  hero: [{ n: 'variant', k: 'select', opts: ['home', 'page'] }, tx('eyebrow'), tx('title'), ta('subtitle'), img('image'), ...ctas,
    { n: 'stats', k: 'list', fields: [txt('value'), tx('label')] }],
  rich_text: [tx('title'), md('body')],
  image_text: [tx('eyebrow'), tx('title'), md('body'), img('image'), { n: 'image_side', k: 'select', opts: ['left', 'right'] }, tx('cta_label'), { n: 'cta_target', k: 'target' }],
  cards: [...head, { n: 'items', k: 'list', fields: [{ n: 'icon', k: 'icon' }, tx('title'), ta('text')] }],
  destinations: head, services: head, testimonials: head,
  pricing: [...head, { n: 'show_packages', k: 'bool' }],
  faq: [tx('eyebrow'), tx('title'), num('limit')],
  cta: [tx('title'), ta('text'), ...ctas],
  video: [tx('title'), txt('url')],
  gallery: [tx('title'), { n: 'images', k: 'list', fields: [img('image'), tx('caption')] }],
  blog_teaser: [tx('eyebrow'), tx('title'), num('limit')],
  booking: [tx('eyebrow'), tx('title'), ta('text'), img('image')],
  quote: [tx('title'), ta('text')],
  contact_form: [tx('title'), ta('text')],
  blog_list: [tx('title')],
  scholarships: [tx('title'), ta('subtitle')],
  universities: [tx('title'), ta('subtitle')],
};

export type TypeCfg = { fields: F[]; title: string; preview?: (d: any, lang: string, pages: any[]) => string; group: string; archive?: boolean };
const pageKeyPath = (key: string) => (d: any, lang: string, pages: any[]) => {
  const p = pages.find((x) => x.draft?.system_key === key);
  const slug = p?.draft?.slug?.[lang] || p?.draft?.slug?.fr || '';
  return `/${lang}/${slug}`;
};

export const TYPES: Record<string, TypeCfg> = {
  page: { group: 'site', title: 'title', fields: [tx('title'), { n: 'slug', k: 'slug' }, ...seo, { n: 'sections', k: 'sections' }],
    preview: (d, lang) => `/${lang}/${d.slug?.[lang] || d.slug?.fr || ''}` },
  destination: { group: 'offer', title: 'name', archive: true, fields: [tx('name'), { n: 'slug', k: 'slug' }, txt('country_code'), tx('tagline'), ta('summary'), md('description'), img('image'),
    { n: 'pricing_mode', k: 'select', opts: ['fixed', 'quote'] }, num('price'),
    { n: 'services', k: 'list', fields: [tx('title'), ta('description'), { n: 'authorized', k: 'bool' }] }, ...seo, { n: 'sections', k: 'sections' }],
    preview: (d, lang) => `/${lang}/destinations/${d.slug?.[lang] || d.slug?.fr}` },
  service: { group: 'offer', title: 'title', fields: [{ n: 'icon', k: 'icon' }, tx('title'), ta('description'), img('image')], preview: pageKeyPath('services') },
  package: { group: 'pricing', title: 'name', fields: [tx('name'), ta('description'), num('extra'), { n: 'destinations', k: 'refs', ref: 'destination' }, { n: 'featured', k: 'bool' },
    { n: 'features', k: 'list', fields: [tx('text')] }], preview: pageKeyPath('pricing') },
  option: { group: 'pricing', title: 'name', fields: [tx('name'), ta('description'), num('price'), { n: 'destinations', k: 'refs', ref: 'destination' }], preview: pageKeyPath('quote') },
  promotion: { group: 'pricing', title: 'name', fields: [tx('name'), txt('code'), { n: 'kind', k: 'select', opts: ['percent', 'fixed'] }, num('value'),
    { n: 'valid_from', k: 'date' }, { n: 'valid_to', k: 'date' }, { n: 'active', k: 'bool' }, { n: 'destinations', k: 'refs', ref: 'destination' }], preview: pageKeyPath('pricing') },
  installment: { group: 'pricing', title: 'name', fields: [tx('name'), num('count'), { n: 'packages', k: 'refs', ref: 'package' }, tx('note')], preview: pageKeyPath('quote') },
  currency: { group: 'pricing', title: 'code', fields: [txt('code'), tx('name'), txt('symbol'), num('rate'), num('decimals')], preview: pageKeyPath('quote') },
  blog_post: { group: 'content', title: 'title', fields: [tx('title'), { n: 'slug', k: 'slug' }, { n: 'category', k: 'ref', ref: 'blog_category' }, { n: 'date', k: 'date' }, txt('author'),
    img('cover'), ta('excerpt'), md('body')], preview: (d, lang) => `/${lang}/blog/${d.slug?.[lang] || d.slug?.fr}` },
  blog_category: { group: 'content', title: 'name', fields: [tx('name'), { n: 'slug', k: 'slug' }], preview: pageKeyPath('blog') },
  faq: { group: 'content', title: 'question', fields: [tx('question'), ta('answer')], preview: pageKeyPath('faq') },
  testimonial: { group: 'content', title: 'name', fields: [txt('name'), tx('role'), ta('quote'), img('photo'), num('rating')], preview: pageKeyPath('home') },
  scholarship: { group: 'content', title: 'title', fields: [tx('title'), tx('country'), tx('level'), ta('description'), txt('link')], preview: pageKeyPath('destinations') },
  university: { group: 'content', title: 'name', fields: [tx('name'), tx('country'), tx('city'), ta('description'), img('image'), txt('website')], preview: pageKeyPath('destinations') },
  workflow: { group: 'portal', title: 'name', fields: [tx('name'), { n: 'profile_type', k: 'select', opts: ['student', 'worker', 'pr'] }, { n: 'active', k: 'bool' },
    { n: 'authorized_notice', k: 'bool' }, { n: 'stages', k: 'list', fields: [txt('key'), tx('name')] },
    { n: 'documents', k: 'list', fields: [txt('key'), tx('name'), { n: 'mandatory', k: 'bool' }, txt('accepted')] },
    { n: 'form_fields', k: 'list', fields: [txt('key'), tx('label'), { n: 'kind', k: 'select', opts: ['text', 'textarea', 'date', 'number'] }, { n: 'required', k: 'bool' }] }] },
};

const link: F[] = [tx('label'), { n: 'target', k: 'target' }];
export const MENU_FIELDS: F[] = [{ n: 'items', k: 'list', fields: [...link, { n: 'children', k: 'list', fields: link }] }];

export const FONTS = ['Montserrat', 'Plus Jakarta Sans', 'Poppins', 'Nunito', 'Raleway', 'Outfit', 'DM Sans', 'Lato', 'Work Sans', 'Manrope'];

export const SETTINGS_FIELDS: Record<string, F[]> = {
  branding: [txt('site_name'), img('logo'), img('favicon'), { n: 'color_primary', k: 'color' }, { n: 'color_secondary', k: 'color' }, { n: 'color_accent', k: 'color' },
    { n: 'font_heading', k: 'font' }, { n: 'font_body', k: 'font' }, tx('slogan')],
  contact: [txt('phone'), txt('whatsapp'), txt('whatsapp_number'), txt('email'), ta('address'), tx('hours'), txt('registration_number'), txt('map_url')],
  footer: [ta('about'), ta('disclaimer'), ta('fee_notice'), tx('authorized_notice'), tx('copyright')],
  social: [{ n: 'links', k: 'list', fields: [{ n: 'network', k: 'select', opts: ['facebook', 'instagram', 'tiktok', 'linkedin', 'youtube', 'x'] }, txt('url')] }],
  seo: [tx('default_title'), ta('default_description'), img('og_image')],
  payment: [md('instructions')],
  booking: [num('slot_minutes'), num('days_ahead'), num('min_notice_hours'),
    { n: 'weekly_hours', k: 'list', fields: [{ n: 'day', k: 'select', opts: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] }, { n: 'start', k: 'time' }, { n: 'end', k: 'time' }] },
    { n: 'blocked_dates', k: 'list', fields: [{ n: 'date', k: 'date' }] }],
};

export function emptyFor(fields: F[]) {
  const o: any = {};
  fields.forEach((f) => {
    if (f.i18n || f.k === 'slug') o[f.n] = { fr: '', en: '' };
    else if (f.k === 'number') o[f.n] = 0;
    else if (f.k === 'bool') o[f.n] = f.n === 'active';
    else if (['list', 'refs', 'sections'].includes(f.k)) o[f.n] = [];
    else if (f.k === 'select') o[f.n] = f.opts?.[0] || '';
    else o[f.n] = '';
  });
  return o;
}

export const isI18n = (v: any) => v && typeof v === 'object' && !Array.isArray(v) && 'fr' in v;
export function countMissing(v: any): number {
  if (isI18n(v) && Object.keys(v).every((k) => k === 'fr' || k === 'en')) return v.fr && !v.en ? 1 : 0;
  if (Array.isArray(v)) return v.reduce((a, x) => a + countMissing(x), 0);
  if (v && typeof v === 'object') return Object.values(v).reduce((a: number, x) => a + countMissing(x), 0) as number;
  return 0;
}
export const labelOf = (v: any) => (isI18n(v) ? v.fr || v.en : v) || '';
