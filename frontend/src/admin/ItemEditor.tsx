import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, Archive, ExternalLink, Loader2, Save, Send, Undo2 } from 'lucide-react';
import { api, errCode } from '../lib/api';
import { Spinner } from '../components/ui-kit';
import { TYPES, SETTINGS_FIELDS, MENU_FIELDS, countMissing } from './schemas';
import { FieldsForm, clearCmsCache, useCmsList } from './fields';
import SectionsEditor from './SectionsEditor';

export function StatusBadges({ status, testid }: any) {
  const { t } = useTranslation();
  const cls: any = { published: 'bg-emerald-100 text-emerald-800', changed: 'bg-sky-100 text-sky-800', draft: 'bg-amber-100 text-amber-800' };
  return (
    <span className="inline-flex gap-1" data-testid={testid}>
      {['fr', 'en'].map((l) => <span key={l} data-testid={testid ? `${testid}-${l}` : undefined} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${cls[status?.[l] || 'draft']}`}>{l.toUpperCase()} · {t(`status.${status?.[l] || 'draft'}`)}</span>)}
    </span>
  );
}

function fieldsFor(type: string, key?: string | null) {
  if (type === 'settings') return SETTINGS_FIELDS[key || ''] || [];
  if (type === 'menu') return MENU_FIELDS;
  return TYPES[type]?.fields || [];
}

export function Editor({ type, id, backTo }: { type: string; id: string; backTo: string }) {
  const { t, i18n } = useTranslation();
  const pages = useCmsList('page');
  const [item, setItem] = useState<any>(null);
  const [draft, setDraft] = useState<any>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  useEffect(() => { api.get(`/cms/${type}/${id}`).then((r) => { setItem(r.data); setDraft(r.data.draft); setDirty(false); }); }, [type, id]);
  if (!item || !draft) return <Spinner />;
  const fields = fieldsFor(type, item.key);
  const hasSections = fields.some((f) => f.k === 'sections');
  const cfg = TYPES[type];
  const titleKey = cfg?.title;
  const heading = (titleKey && (draft[titleKey]?.fr ?? draft[titleKey])) || t(`settingsKeys.${item.key}`, { defaultValue: item.key || '' });
  const missing = countMissing(draft);

  const save = async () => {
    const r = await api.put(`/cms/${type}/${id}`, { draft });
    setItem(r.data); setDraft(r.data.draft); setDirty(false); clearCmsCache();
    return r.data;
  };
  const run = async (label: string, fn: () => Promise<any>, ok: string) => {
    setBusy(label);
    try { await fn(); toast.success(t(ok)); } catch (e) { toast.error(t(`errors.${errCode(e)}`)); } finally { setBusy(''); }
  };
  const publish = (langs: string[]) => run(`pub-${langs.join()}`, async () => { await save(); const r = await api.post(`/cms/${type}/${id}/publish`, { langs }); setItem(r.data); }, 'admin.published_ok');
  const unpublish = (langs: string[]) => run(`unpub-${langs.join()}`, async () => { const r = await api.post(`/cms/${type}/${id}/unpublish`, { langs }); setItem(r.data); }, 'admin.unpublished_ok');
  const preview = async (lang: string) => {
    await run('preview', save, 'admin.saved');
    const path = cfg?.preview ? cfg.preview(draft, lang, pages) : `/${lang}/`;
    window.open(`${path}?preview=1`, '_blank');
  };
  const toggleArchive = () => run('archive', async () => { const r = await api.put(`/cms/${type}/${id}`, { archived: !item.archived }); setItem(r.data); clearCmsCache(); }, 'admin.saved');
  const B = ({ k, onClick, children, cls = 'btn-outline', testid }: any) => (
    <button type="button" data-testid={testid} disabled={!!busy} onClick={onClick} className={`${cls} btn-sm`}>{busy === k && <Loader2 className="w-3.5 h-3.5 animate-spin" />}{children}</button>
  );
  const change = (v: any) => { setDraft(v); setDirty(true); };

  return (
    <div data-testid="item-editor">
      <Link to={backTo} className="inline-flex items-center gap-1 text-sm font-semibold text-ev-blue mb-4" data-testid="editor-back-link"><ArrowLeft className="w-4 h-4" />{t('admin.back')}</Link>
      <div className="sticky top-16 z-20 -mx-4 sm:-mx-8 px-4 sm:px-8 py-3 bg-slate-50/95 backdrop-blur border-b border-slate-200 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[200px]">
            <h1 className="font-heading text-xl font-black text-ev-blue truncate" data-testid="editor-title">{heading || t('admin.untitled')}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <StatusBadges status={item.status} testid="editor-status" />
              {item.archived && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-300">{t('admin.archived')}</span>}
              {missing > 0 && <span data-testid="editor-missing-translations" className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700"><AlertTriangle className="w-3 h-3" />{t('admin.missing_count', { count: missing })}</span>}
              {dirty && <span className="text-[10px] font-bold text-ev-orange" data-testid="editor-unsaved">{t('admin.unsaved')}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <B k="save" testid="editor-save-draft" onClick={() => run('save', save, 'admin.saved')}><Save className="w-3.5 h-3.5" />{t('admin.save_draft')}</B>
            <B k="preview" testid="editor-preview-fr" onClick={() => preview('fr')}><ExternalLink className="w-3.5 h-3.5" />{t('admin.preview')} FR</B>
            <B k="preview" testid="editor-preview-en" onClick={() => preview('en')}><ExternalLink className="w-3.5 h-3.5" />{t('admin.preview')} EN</B>
            <B k="pub-fr" cls="btn-blue" testid="editor-publish-fr" onClick={() => publish(['fr'])}><Send className="w-3.5 h-3.5" />{t('admin.publish')} FR</B>
            <B k="pub-en" cls="btn-blue" testid="editor-publish-en" onClick={() => publish(['en'])}><Send className="w-3.5 h-3.5" />{t('admin.publish')} EN</B>
            <B k="pub-fr,en" cls="btn-orange" testid="editor-publish-all" onClick={() => publish(['fr', 'en'])}><Send className="w-3.5 h-3.5" />{t('admin.publish_all')}</B>
          </div>
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_280px] items-start">
        <div className="space-y-6">
          <div className="card p-5 sm:p-7"><FieldsForm fields={fields} value={draft} onChange={change} testid="editor" /></div>
          {hasSections && (
            <div className="card p-5 sm:p-7">
              <h2 className="font-heading font-black text-ev-blue mb-4">{t('admin.sections')}</h2>
              <SectionsEditor value={draft.sections} onChange={(s) => change({ ...draft, sections: s })} />
            </div>
          )}
        </div>
        <aside className="card p-5 space-y-3 text-sm">
          <h3 className="font-bold text-ev-blue">{t('admin.publication')}</h3>
          {['fr', 'en'].map((l) => (
            <div key={l} className="flex items-center justify-between gap-2">
              <span>{l.toUpperCase()} : {item.published_at?.[l] ? new Date(item.published_at[l]).toLocaleString(i18n.language) : '—'}</span>
              {item.status?.[l] !== 'draft' && <button type="button" data-testid={`editor-unpublish-${l}`} className="text-xs text-red-600 inline-flex items-center gap-1" onClick={() => unpublish([l])}><Undo2 className="w-3 h-3" />{t('admin.unpublish')}</button>}
            </div>
          ))}
          <p className="text-xs text-slate-400">{t('admin.publish_help')}</p>
          {cfg?.archive && <button type="button" data-testid="editor-archive-toggle" onClick={toggleArchive} className="btn-outline btn-sm w-full"><Archive className="w-3.5 h-3.5" />{t(item.archived ? 'admin.unarchive' : 'admin.archive')}</button>}
        </aside>
      </div>
    </div>
  );
}

export default function ItemEditorRoute() {
  const { type = '', id = '', lang } = useParams();
  return <Editor type={type} id={id} backTo={`/${lang}/admin/content/${type}`} />;
}

export function KeyedEditor({ type }: { type: 'settings' | 'menu' }) {
  const { key, lang } = useParams();
  const items = useCmsList(type);
  const item = items.find((x) => x.key === key);
  if (!item) return <Spinner />;
  return <Editor key={item.id} type={type} id={item.id} backTo={`/${lang}/admin`} />;
}
