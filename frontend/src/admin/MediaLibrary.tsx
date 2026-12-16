import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FileText, Film, Loader2, Search, Trash2, Upload } from 'lucide-react';
import { api, errCode, mediaUrl } from '../lib/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';

function useMedia() {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const load = (query = q) => api.get('/cms-media', { params: { q: query } }).then((r) => setItems(r.data));
  useEffect(() => { load(''); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { items, q, setQ, load };
}

function UploadButton({ onDone }: any) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append('file', file);
      try { await api.post('/cms-media', fd); toast.success(t('media.uploaded', { name: file.name })); }
      catch (e: any) { toast.error(`${file.name}: ${t(`errors.${errCode(e)}`, e?.response?.data?.detail || {})}`); }
    }
    setBusy(false);
    if (ref.current) ref.current.value = '';
    onDone();
  };
  return (
    <>
      <input ref={ref} data-testid="media-upload-input" type="file" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
      <button type="button" data-testid="media-upload-button" className="btn-orange btn-sm" disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}{t('media.upload')}
      </button>
    </>
  );
}

function Thumb({ m }: any) {
  if (m.kind === 'image') return <img src={mediaUrl(m.url)} alt={m.alt?.fr || ''} loading="lazy" className="w-full h-full object-cover" />;
  const I = m.kind === 'video' ? Film : FileText;
  return <div className="w-full h-full flex items-center justify-center text-slate-400"><I className="w-8 h-8" /></div>;
}

function Toolbar({ media }: any) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-3 items-center mb-5">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
        <input data-testid="media-search-input" className="input pl-9" placeholder={t('media.search')} value={media.q}
          onChange={(e) => { media.setQ(e.target.value); media.load(e.target.value); }} />
      </div>
      <UploadButton onDone={() => media.load()} />
      <p className="text-xs text-slate-400 w-full">{t('media.limits')}</p>
    </div>
  );
}

export function MediaPicker({ open, onClose, onPick }: any) {
  const { t } = useTranslation();
  const media = useMedia();
  useEffect(() => { if (open) media.load(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open} onOpenChange={(o: boolean) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto" data-testid="media-picker-dialog">
        <DialogHeader><DialogTitle>{t('media.title')}</DialogTitle></DialogHeader>
        <Toolbar media={media} />
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
          {media.items.map((m) => (
            <button type="button" key={m.id} data-testid={`media-pick-${m.id}`} onClick={() => onPick(m)} className="aspect-square rounded-xl overflow-hidden border-2 border-transparent hover:border-ev-orange bg-slate-100">
              <Thumb m={m} />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AltEditor({ m, onSaved }: any) {
  const { t } = useTranslation();
  const [alt, setAlt] = useState(m.alt || { fr: '', en: '' });
  const save = async () => { await api.put(`/cms-media/${m.id}`, { alt }); toast.success(t('admin.saved')); onSaved(); };
  return (
    <div className="space-y-2 mt-3">
      {(['fr', 'en'] as const).map((l) => <input key={l} data-testid={`media-alt-${l}-${m.id}`} className="input !py-1.5 text-xs" placeholder={`${t('media.alt')} ${l.toUpperCase()}`} value={alt[l] || ''} onChange={(e) => setAlt({ ...alt, [l]: e.target.value })} />)}
      <button type="button" data-testid={`media-alt-save-${m.id}`} className="btn-blue btn-sm w-full" onClick={save}>{t('admin.save')}</button>
    </div>
  );
}

export default function MediaLibrary() {
  const { t } = useTranslation();
  const media = useMedia();
  const remove = async (m: any) => {
    if (!window.confirm(t('admin.confirm_delete'))) return;
    try { await api.delete(`/cms-media/${m.id}`); media.load(); }
    catch (e: any) { toast.error(t(`errors.${errCode(e)}`, e?.response?.data?.detail || {})); }
  };
  return (
    <div data-testid="media-library">
      <h1 className="font-heading text-2xl font-black text-ev-blue mb-6">{t('media.title')}</h1>
      <Toolbar media={media} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {media.items.map((m) => (
          <div key={m.id} data-testid={`media-item-${m.id}`} className="card p-3">
            <div className="aspect-[4/3] rounded-lg overflow-hidden bg-slate-100"><Thumb m={m} /></div>
            <div className="flex items-center justify-between gap-2 mt-2">
              <p className="text-xs font-semibold truncate" title={m.original_name}>{m.original_name}</p>
              <button type="button" data-testid={`media-delete-${m.id}`} onClick={() => remove(m)}><Trash2 className="w-4 h-4 text-red-500" /></button>
            </div>
            <p className="text-[10px] text-slate-400">{(m.size / 1024).toFixed(0)} KB</p>
            <AltEditor m={m} onSaved={() => media.load()} />
          </div>
        ))}
      </div>
    </div>
  );
}
