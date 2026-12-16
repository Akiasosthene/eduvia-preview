import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight, Copy, Eye, EyeOff, GripVertical, Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { SECTION_FIELDS, emptyFor, countMissing } from './schemas';
import { FieldsForm } from './fields';

const uid = () => Math.random().toString(36).slice(2, 12);

export default function SectionsEditor({ value, onChange }: { value: any[]; onChange: (v: any[]) => void }) {
  const { t } = useTranslation();
  const sections = value || [];
  const [open, setOpen] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [newType, setNewType] = useState('hero');
  const move = (from: number, to: number) => {
    if (to < 0 || to >= sections.length || from === to) return;
    const next = [...sections]; const [x] = next.splice(from, 1); next.splice(to, 0, x); onChange(next);
  };
  const update = (i: number, patch: any) => onChange(sections.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const add = () => {
    const s = { id: uid(), type: newType, hidden: false, data: emptyFor(SECTION_FIELDS[newType]) };
    onChange([...sections, s]); setOpen(s.id);
  };
  return (
    <div data-testid="sections-editor" className="space-y-3">
      {sections.map((s, i) => {
        const missing = countMissing(s.data);
        const title = s.data?.title?.fr || '';
        return (
          <div key={s.id} data-testid={`section-row-${i}`} draggable
            onDragStart={(e) => { e.stopPropagation(); setDrag(i); }} onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.stopPropagation(); if (drag !== null) move(drag, i); setDrag(null); }}
            className={`rounded-2xl border bg-white transition-opacity ${s.hidden ? 'opacity-60 border-dashed' : 'border-slate-200'} ${drag === i ? 'ring-2 ring-ev-orange' : ''}`}>
            <div className="flex items-center gap-2 px-3 py-3">
              <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" data-testid={`section-drag-${i}`} />
              <button type="button" className="flex-1 flex items-center gap-2 text-left min-w-0" onClick={() => setOpen(open === s.id ? null : s.id)} data-testid={`section-toggle-${i}`}>
                {open === s.id ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                <span className="text-xs font-black uppercase tracking-wider text-ev-blue shrink-0">{t(`sectionTypes.${s.type}`)}</span>
                <span className="text-sm text-slate-500 truncate">{title}</span>
                {s.hidden && <span className="text-[10px] font-bold bg-slate-200 rounded-full px-2 py-0.5 shrink-0">{t('admin.hidden')}</span>}
                {missing > 0 && <span className="text-[10px] font-bold bg-amber-100 text-amber-700 rounded-full px-2 py-0.5 shrink-0">{t('admin.missing_count', { count: missing })}</span>}
              </button>
              <button type="button" aria-label="up" onClick={() => move(i, i - 1)} data-testid={`section-up-${i}`}><ArrowUp className="w-4 h-4 text-slate-500" /></button>
              <button type="button" aria-label="down" onClick={() => move(i, i + 1)} data-testid={`section-down-${i}`}><ArrowDown className="w-4 h-4 text-slate-500" /></button>
              <button type="button" aria-label="hide" onClick={() => update(i, { hidden: !s.hidden })} data-testid={`section-hide-${i}`} title={t(s.hidden ? 'admin.show' : 'admin.hide')}>
                {s.hidden ? <EyeOff className="w-4 h-4 text-slate-500" /> : <Eye className="w-4 h-4 text-slate-500" />}
              </button>
              <button type="button" aria-label="duplicate" onClick={() => onChange([...sections.slice(0, i + 1), { ...JSON.parse(JSON.stringify(s)), id: uid() }, ...sections.slice(i + 1)])}><Copy className="w-4 h-4 text-slate-500" /></button>
              <button type="button" aria-label="delete" data-testid={`section-delete-${i}`} onClick={() => window.confirm(t('admin.confirm_delete')) && onChange(sections.filter((_, k) => k !== i))}><Trash2 className="w-4 h-4 text-red-500" /></button>
            </div>
            {open === s.id && (
              <div className="border-t border-slate-100 p-4 bg-slate-50/60 rounded-b-2xl">
                <FieldsForm fields={SECTION_FIELDS[s.type] || []} value={s.data} onChange={(d: any) => update(i, { data: d })} testid={`section-${i}`} />
              </div>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2 items-center pt-2">
        <select data-testid="section-add-type" className="input !w-auto" value={newType} onChange={(e) => setNewType(e.target.value)}>
          {Object.keys(SECTION_FIELDS).map((k) => <option key={k} value={k}>{t(`sectionTypes.${k}`)}</option>)}
        </select>
        <button type="button" data-testid="section-add-button" className="btn-blue btn-sm" onClick={add}><Plus className="w-4 h-4" />{t('admin.add_section')}</button>
      </div>
    </div>
  );
}
