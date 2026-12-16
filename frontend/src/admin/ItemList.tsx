import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AlertTriangle, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, errCode } from '../lib/api';
import { Spinner } from '../components/ui-kit';
import { TYPES, emptyFor, labelOf } from './schemas';
import { StatusBadges } from './ItemEditor';
import { clearCmsCache } from './fields';

export default function ItemList() {
  const { t } = useTranslation();
  const { type = '', lang } = useParams();
  const navigate = useNavigate();
  const cfg = TYPES[type];
  const [items, setItems] = useState<any[] | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const load = () => api.get(`/cms/${type}`).then((r) => setItems(r.data));
  useEffect(() => { setItems(null); load(); }, [type]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cfg) return null;
  if (!items) return <Spinner />;

  const create = async () => {
    const draft = emptyFor(cfg.fields);
    draft[cfg.title] = cfg.fields.find((f) => f.n === cfg.title)?.i18n ? { fr: t('admin.new_item'), en: '' } : t('admin.new_item');
    if (draft.slug) draft.slug = { fr: `${t('admin.new_slug')}-${Date.now().toString(36)}`, en: `new-${Date.now().toString(36)}` };
    try {
      const r = await api.post(`/cms/${type}`, { draft });
      clearCmsCache();
      navigate(`/${lang}/admin/content/${type}/${r.data.id}`);
    } catch (e) { toast.error(t(`errors.${errCode(e)}`)); }
  };
  const remove = async (it: any) => {
    if (!window.confirm(t(cfg.archive ? 'admin.confirm_archive' : 'admin.confirm_delete'))) return;
    await api.delete(`/cms/${type}/${it.id}`);
    clearCmsCache(); load();
  };
  const drop = async (to: number) => {
    if (drag === null || drag === to) return;
    const next = [...items]; const [x] = next.splice(drag, 1); next.splice(to, 0, x);
    setItems(next); setDrag(null);
    await api.post(`/cms/${type}/reorder`, { ids: next.map((i) => i.id) });
    clearCmsCache();
  };
  return (
    <div data-testid={`item-list-${type}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="font-heading text-2xl font-black text-ev-blue">{t(`types.${type}_plural`)}</h1>
        <button data-testid="item-create-button" onClick={create} className="btn-orange btn-sm"><Plus className="w-4 h-4" />{t('admin.create')}</button>
      </div>
      <p className="text-xs text-slate-400 mb-3">{t('admin.drag_hint')}</p>
      <div className="card divide-y divide-slate-100">
        {items.length === 0 && <p className="p-6 text-sm text-slate-500">{t('admin.empty')}</p>}
        {items.map((it, i) => (
          <div key={it.id} data-testid={`item-row-${i}`} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(i)}
            className={`flex flex-wrap items-center gap-3 px-4 py-3 ${it.archived ? 'opacity-50' : ''}`}>
            <GripVertical className="w-4 h-4 text-slate-300 cursor-grab" />
            <Link to={`/${lang}/admin/content/${type}/${it.id}`} className="flex-1 min-w-[160px] font-semibold text-slate-800 hover:text-ev-blue" data-testid={`item-link-${i}`}>
              {labelOf(it.draft?.[cfg.title]) || t('admin.untitled')}
              {it.draft?.slug && <span className="block text-xs font-normal text-slate-400">/{it.draft.slug.fr} · /{it.draft.slug.en}</span>}
            </Link>
            {it.archived && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-300">{t('admin.archived')}</span>}
            {it.missing_en > 0 && <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700" data-testid={`item-missing-${i}`}><AlertTriangle className="w-3 h-3" />{t('admin.missing_count', { count: it.missing_en })}</span>}
            <StatusBadges status={it.status} testid={`item-status-${i}`} />
            <Link to={`/${lang}/admin/content/${type}/${it.id}`} aria-label="edit" data-testid={`item-edit-${i}`}><Pencil className="w-4 h-4 text-slate-500" /></Link>
            {!it.key && !it.draft?.system_key && !it.archived && <button aria-label="delete" data-testid={`item-delete-${i}`} onClick={() => remove(it)}><Trash2 className="w-4 h-4 text-red-500" /></button>}
          </div>
        ))}
      </div>
    </div>
  );
}
