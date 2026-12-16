import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Download, Loader2, Paperclip, Send } from 'lucide-react';
import { errCode, openProtected } from '../lib/api';

const TONE: Record<string, string> = {
  missing: 'bg-slate-100 text-slate-600', uploaded: 'bg-sky-100 text-sky-800', approved: 'bg-emerald-100 text-emerald-800', rejected: 'bg-red-100 text-red-700',
  draft: 'bg-amber-100 text-amber-800', submitted: 'bg-sky-100 text-sky-800', reopened: 'bg-amber-100 text-amber-800', completed: 'bg-emerald-100 text-emerald-800',
  unpaid: 'bg-red-100 text-red-700', partial: 'bg-amber-100 text-amber-800', paid: 'bg-emerald-100 text-emerald-800',
  requested: 'bg-slate-100 text-slate-600', sent: 'bg-sky-100 text-sky-800', accepted: 'bg-emerald-100 text-emerald-800', expired: 'bg-slate-200 text-slate-500',
  confirmed: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-slate-200 text-slate-500',
};

export function Badge({ s, testid }: { s: string; testid?: string }) {
  const { t } = useTranslation();
  return <span data-testid={testid} className={`inline-block text-[11px] font-bold rounded-full px-2.5 py-0.5 whitespace-nowrap ${TONE[s] || 'bg-slate-100'}`}>{t(`portal.st_${s}`)}</span>;
}

export const fmtWhen = (iso: string, lang: string) =>
  new Date(iso).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { timeZone: 'Africa/Abidjan', dateStyle: 'medium', timeStyle: 'short' });

export function Progress({ stages, index, progress }: any) {
  return (
    <div data-testid="app-progress">
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-gradient-to-r from-ev-sky to-ev-orange transition-[width] duration-700" style={{ width: `${progress}%` }} /></div>
      <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
        {stages.map((s: string, i: number) => <li key={i} className={i <= index ? 'font-bold text-ev-blue' : 'text-slate-400'}>{i + 1}. {s}</li>)}
      </ol>
    </div>
  );
}

export function DownloadBtn({ path, label, testid }: any) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await openProtected(path); } catch (e) { toast.error(t(`errors.${errCode(e)}`)); } finally { setBusy(false); } };
  return <button type="button" data-testid={testid} onClick={go} className="inline-flex items-center gap-1 text-xs font-semibold text-ev-blue hover:underline">{busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}{label}</button>;
}

export function Thread({ messages, onSend, lang }: { messages: any[]; onSend: (fd: FormData) => Promise<any>; lang: string }) {
  const { t } = useTranslation();
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() && !file) return;
    const fd = new FormData();
    fd.append('body', body);
    if (file) fd.append('file', file);
    setBusy(true);
    try { await onSend(fd); setBody(''); setFile(null); } catch (err) { toast.error(t(`errors.${errCode(err)}`, (err as any)?.response?.data?.detail || {})); } finally { setBusy(false); }
  };
  return (
    <div data-testid="message-thread">
      <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
        {messages.length === 0 && <p className="text-sm text-slate-500">{t('portal.no_messages')}</p>}
        {messages.map((m, i) => (
          <div key={m.id} data-testid={`message-${i}`} className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${m.mine ? 'ml-auto bg-ev-blue text-white' : 'bg-slate-100 text-slate-800'}`}>
            <p className={`text-[10px] font-bold mb-1 ${m.mine ? 'text-sky-200' : 'text-slate-500'}`}>{m.sender_name} · {fmtWhen(m.created_at, lang)}</p>
            {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
            {m.attachment && <div className={`mt-2 ${m.mine ? '[&_button]:text-white' : ''}`}><DownloadBtn path={`/files/messages/${m.id}`} label={m.attachment.name} testid={`message-attachment-${i}`} /></div>}
          </div>
        ))}
      </div>
      <form onSubmit={send} className="mt-4 flex flex-col sm:flex-row gap-2">
        <textarea data-testid="message-input" rows={2} className="input flex-1" value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('portal.write_message')} />
        <div className="flex gap-2 items-center">
          <label className="btn-outline btn-sm cursor-pointer" title={t('portal.attach')}><Paperclip className="w-4 h-4" /><span className="max-w-[120px] truncate">{file ? file.name : t('portal.attach')}</span>
            <input data-testid="message-file-input" type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>
          <button data-testid="message-send-button" disabled={busy} className="btn-orange btn-sm">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}{t('portal.send')}</button>
        </div>
      </form>
    </div>
  );
}

export function Timeline({ items, lang }: any) {
  const { t } = useTranslation();
  const txt = (e: any) => {
    const d = e.data || {};
    const pick = (v: any) => (v && typeof v === 'object' ? v[lang] || v.fr : v);
    return t(`portal.ev_${e.kind}`, { ref: d.ref || '', stage: pick(d.stage), doc: pick(d.doc), version: d.version, reason: d.reason, sender: d.sender, amount: d.amount });
  };
  return (
    <ol data-testid="app-timeline" className="relative border-l-2 border-slate-200 ml-2 space-y-4">
      {items.map((e: any, i: number) => (
        <li key={i} className="pl-4 relative"><span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-ev-sky" />
          <p className="text-sm text-slate-700">{txt(e)}</p><p className="text-[11px] text-slate-400">{fmtWhen(e.created_at, lang)}</p></li>
      ))}
    </ol>
  );
}
