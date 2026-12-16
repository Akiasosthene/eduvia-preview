import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, GripVertical, ImageIcon, Plus, Trash2, X, AlertTriangle } from 'lucide-react';
import { api, mediaUrl } from '../lib/api';
import { ICON_NAMES } from '../components/ui-kit';
import { F, FONTS, emptyFor, labelOf } from './schemas';
import { MediaPicker } from './MediaLibrary';

const cache: Record<string, Promise<any[]>> = {};
export function useCmsList(type: string, bust = 0) {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    const key = `${type}:${bust}`;
    if (!cache[key]) cache[key] = api.get(`/cms/${type}`).then((r) => r.data);
    cache[key].then(setItems).catch(() => delete cache[key]);
  }, [type, bust]);
  return items;
}
export const clearCmsCache = () => Object.keys(cache).forEach((k) => delete cache[k]);

function TargetSelect({ value, onChange, testid }: any) {
  const { t } = useTranslation();
  const pages = useCmsList('page');
  const dests = useCmsList('destination');
  const opts = [
    ...pages.map((p) => ({ v: p.draft?.system_key ? `page:${p.draft.system_key}` : `page:${p.id}`, l: `${t('types.page')} — ${labelOf(p.draft?.title)}` })),
    ...dests.filter((d) => !d.archived).map((d) => ({ v: `destination:${d.id}`, l: `${t('types.destination')} — ${labelOf(d.draft?.name)}` })),
    ...['login', 'register', 'dashboard'].map((r) => ({ v: `route:${r}`, l: `${t('admin.route')} — ${t(`admin.route_${r}`)}` })),
  ];
  const custom = value && !opts.some((o) => o.v === value);
  return (
    <div className="flex gap-2">
      <select data-testid={testid} className="input" value={custom ? '__custom' : value || ''} onChange={(e) => onChange(e.target.value === '__custom' ? 'https://' : e.target.value)}>
        <option value="">—</option>
        {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
        <option value="__custom">{t('admin.custom_url')}</option>
      </select>
      {custom && <input className="input" value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

function RefSelect({ f, value, onChange, testid }: any) {
  const items = useCmsList(f.ref);
  const { t } = useTranslation();
  if (f.k === 'ref') return (
    <select data-testid={testid} className="input" value={value || ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">—</option>
      {items.map((x) => <option key={x.id} value={x.id}>{labelOf(x.draft?.name || x.draft?.title)}</option>)}
    </select>
  );
  const sel: string[] = value || [];
  return (
    <div className="flex flex-wrap gap-2" data-testid={testid}>
      <span className="text-xs text-slate-400 self-center">{sel.length ? '' : t('admin.all_items')}</span>
      {items.filter((x) => !x.archived).map((x) => {
        const on = sel.includes(x.id);
        return <button type="button" key={x.id} onClick={() => onChange(on ? sel.filter((s) => s !== x.id) : [...sel, x.id])}
          className={`px-3 py-1 rounded-full text-xs font-semibold border ${on ? 'bg-ev-blue text-white border-ev-blue' : 'bg-white border-slate-300 text-slate-600'}`}>{labelOf(x.draft?.name || x.draft?.title)}</button>;
      })}
    </div>
  );
}

function ImageInput({ value, onChange, testid }: any) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <div className="w-20 h-14 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
        {value ? <img src={mediaUrl(value)} alt="" className="w-full h-full object-cover" /> : <ImageIcon className="w-5 h-5 text-slate-400" />}
      </div>
      <button type="button" data-testid={testid} className="btn-outline btn-sm" onClick={() => setOpen(true)}>{t('admin.choose_media')}</button>
      {value && <button type="button" className="text-xs text-red-600" onClick={() => onChange('')}><X className="w-4 h-4" /></button>}
      <MediaPicker open={open} onClose={() => setOpen(false)} onPick={(m: any) => { onChange(m.url); setOpen(false); }} />
    </div>
  );
}

function Plain({ f, value, onChange, testid }: any) {
  const { t } = useTranslation();
  const p = { 'data-testid': testid, className: 'input', value: value ?? '', onChange: (e: any) => onChange(e.target.value) };
  switch (f.k) {
    case 'textarea': return <textarea rows={3} {...p} />;
    case 'md': return <textarea rows={8} {...p} className="input font-mono text-xs" placeholder={t('admin.markdown_hint')} />;
    case 'number': return <input type="number" step="any" {...p} onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))} />;
    case 'date': return <input type="date" {...p} />;
    case 'time': return <input type="time" {...p} />;
    case 'color': return <div className="flex gap-2"><input type="color" className="h-10 w-14 rounded border" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} /><input {...p} /></div>;
    case 'bool': return <label className="inline-flex items-center gap-2 text-sm"><input data-testid={testid} type="checkbox" className="w-4 h-4 accent-[rgb(var(--c-accent))]" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{t('admin.yes')}</label>;
    case 'select': return <select {...p}>{f.opts.map((o: string) => <option key={o} value={o}>{t(`opts.${o}`)}</option>)}</select>;
    case 'icon': return <select {...p}>{ICON_NAMES.map((o) => <option key={o} value={o}>{o}</option>)}</select>;
    case 'font': return <select {...p}>{FONTS.map((o) => <option key={o} value={o}>{o}</option>)}</select>;
    case 'image': return <ImageInput value={value} onChange={onChange} testid={testid} />;
    case 'target': return <TargetSelect value={value} onChange={onChange} testid={testid} />;
    case 'ref': case 'refs': return <RefSelect f={f} value={value} onChange={onChange} testid={testid} />;
    default: return <input {...p} />;
  }
}

export function ListField({ f, value, onChange, testid }: any) {
  const { t } = useTranslation();
  const items: any[] = value || [];
  const [drag, setDrag] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items]; const [x] = next.splice(from, 1); next.splice(to, 0, x); onChange(next);
  };
  return (
    <div className="space-y-3" data-testid={testid}>
      {items.map((it, i) => (
        <div key={i} draggable onDragStart={(e) => { e.stopPropagation(); setDrag(i); }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.stopPropagation(); if (drag !== null) move(drag, i); setDrag(null); }}
          className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex items-center gap-2 mb-2 text-xs text-slate-400">
            <GripVertical className="w-4 h-4 cursor-grab" /><span className="font-bold">#{i + 1}</span>
            <span className="flex-1" />
            <button type="button" onClick={() => move(i, i - 1)} aria-label="up"><ArrowUp className="w-4 h-4" /></button>
            <button type="button" onClick={() => move(i, i + 1)} aria-label="down"><ArrowDown className="w-4 h-4" /></button>
            <button type="button" data-testid={`${testid}-remove-${i}`} onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="remove"><Trash2 className="w-4 h-4 text-red-500" /></button>
          </div>
          <FieldsForm fields={f.fields} value={it} onChange={(v: any) => onChange(items.map((x, k) => (k === i ? v : x)))} testid={`${testid}-${i}`} compact />
        </div>
      ))}
      <button type="button" data-testid={`${testid}-add`} className="btn-outline btn-sm" onClick={() => onChange([...items, emptyFor(f.fields)])}><Plus className="w-4 h-4" />{t('admin.add_item')}</button>
    </div>
  );
}

export function FieldInput({ f, value, onChange, testid }: any) {
  const { t } = useTranslation();
  if (f.k === 'list') return <ListField f={f} value={value} onChange={onChange} testid={testid} />;
  if (f.i18n || f.k === 'slug') {
    const v = value && typeof value === 'object' ? value : { fr: value || '', en: '' };
    const missing = !!v.fr && !v.en;
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {(['fr', 'en'] as const).map((l) => (
          <div key={l} className={`border-l-4 pl-3 ${l === 'fr' ? 'border-l-ev-blue' : 'border-l-ev-sky'}`}>
            <span className="text-[10px] font-black tracking-wider text-slate-400 flex items-center gap-2">{l.toUpperCase()}
              {l === 'en' && missing && <span data-testid={`${testid}-missing-en`} className="inline-flex items-center gap-1 text-amber-700 bg-amber-100 rounded-full px-2 py-0.5 normal-case font-semibold"><AlertTriangle className="w-3 h-3" />{t('admin.missing_translation')}</span>}
            </span>
            <Plain f={{ ...f, k: f.k === 'slug' ? 'text' : f.k }} value={v[l]} onChange={(x: any) => onChange({ ...v, [l]: x })} testid={`${testid}-${l}`} />
          </div>
        ))}
      </div>
    );
  }
  return <Plain f={f} value={value} onChange={onChange} testid={testid} />;
}

export function FieldsForm({ fields, value, onChange, testid, compact = false }: any) {
  const { t } = useTranslation();
  return (
    <div className={compact ? 'space-y-3' : 'space-y-5'}>
      {fields.filter((f: F) => f.k !== 'sections').map((f: F) => (
        <div key={f.n}>
          <p className="label">{t(`fields.${f.n}`)}</p>
          <FieldInput f={f} value={value?.[f.n]} onChange={(v: any) => onChange({ ...value, [f.n]: v })} testid={`${testid}-field-${f.n}`} />
        </div>
      ))}
    </div>
  );
}
