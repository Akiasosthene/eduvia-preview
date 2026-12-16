import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { fmtXof } from '../lib/format';
import { Spinner } from '../components/ui-kit';

const COLS: Record<string, string[]> = {
  leads: ['created_at', 'source', 'ref', 'name', 'email', 'phone', 'destination', 'lang'],
  quotes: ['created_at', 'ref', 'status', 'destination_name', 'total', 'name', 'email', 'phone', 'lang'],
  bookings: ['slot', 'ref', 'name', 'channel', 'destination', 'email', 'phone', 'lang'],
  emails: ['created_at', 'to', 'lang', 'kind', 'subject', 'status'],
  messages: ['created_at', 'name', 'email', 'phone', 'subject', 'message'],
  users: ['email', 'name', 'role', 'profile_type', 'lang', 'auth_provider', 'created_at'],
};

function Cell({ col, v, lang }: any) {
  const { t } = useTranslation();
  if (v == null || v === '') return <span className="text-slate-300">—</span>;
  if (col === 'created_at' || col === 'slot') return <>{new Date(v).toLocaleString(lang, { timeZone: 'Africa/Abidjan', dateStyle: 'short', timeStyle: 'short' })}</>;
  if (col === 'total') return <>{fmtXof(v)}</>;
  if (['source', 'status', 'channel', 'role', 'profile_type', 'kind'].includes(col)) return <span className="text-[11px] font-bold bg-slate-100 rounded-full px-2 py-0.5">{t(`records.v_${v}`, { defaultValue: v })}</span>;
  return <>{String(v)}</>;
}

export default function Records({ name: fixed }: { name?: string }) {
  const { t, i18n } = useTranslation();
  const params = useParams();
  const name = fixed || params.name || 'leads';
  const [data, setData] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [source, setSource] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    const req = name === 'users' ? api.get('/admin/users').then((r) => ({ items: r.data, total: r.data.length })) : api.get(`/admin/records/${name}`, { params: { page, source } }).then((r) => r.data);
    req.then(setData);
  }, [name, page, source]);
  const cols = COLS[name] || [];
  return (
    <div data-testid={`records-${name}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="font-heading text-2xl font-black text-ev-blue">{t(`records.${name}`)} {data && <span className="text-slate-400 text-base">({data.total})</span>}</h1>
        {name === 'leads' && (
          <select data-testid="leads-source-filter" className="input !w-auto" value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }}>
            <option value="">{t('records.all_sources')}</option>
            {['quote', 'booking', 'contact'].map((s) => <option key={s} value={s}>{t(`records.v_${s}`)}</option>)}
          </select>
        )}
      </div>
      {!data ? <Spinner /> : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>{cols.map((c) => <th key={c} className="px-4 py-3 whitespace-nowrap">{t(`records.col_${c}`)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.length === 0 && <tr><td colSpan={cols.length} className="px-4 py-6 text-slate-500">{t('admin.empty')}</td></tr>}
              {data.items.map((row: any, i: number) => (
                <React.Fragment key={row.id}>
                  <tr data-testid={`record-row-${i}`} className="hover:bg-sky-50/40 cursor-pointer" onClick={() => setOpen(open === row.id ? null : row.id)}>
                    {cols.map((c) => <td key={c} data-testid={`record-${i}-${c}`} className="px-4 py-3 whitespace-nowrap max-w-[260px] truncate"><Cell col={c} v={row[c]} lang={i18n.language} /></td>)}
                  </tr>
                  {open === row.id && (
                    <tr><td colSpan={cols.length} className="px-4 py-4 bg-slate-50">
                      {name === 'emails' ? <pre data-testid={`email-body-${i}`} className="whitespace-pre-wrap text-xs text-slate-700 font-body">{row.body}{row.error ? `\n\n${t('records.error')}: ${row.error}` : ''}</pre>
                        : <pre className="whitespace-pre-wrap text-xs text-slate-600">{JSON.stringify(row, null, 2)}</pre>}
                    </td></tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.total > 50 && name !== 'users' && (
        <div className="flex gap-2 mt-4">
          <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('admin.prev')}</button>
          <button className="btn-outline btn-sm" disabled={page * 50 >= data.total} onClick={() => setPage(page + 1)}>{t('admin.next')}</button>
        </div>
      )}
    </div>
  );
}
