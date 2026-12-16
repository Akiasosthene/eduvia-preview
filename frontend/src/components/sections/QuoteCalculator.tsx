import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Loader2, Tag } from 'lucide-react';
import { api, errCode, errFields } from '../../lib/api';
import { useSite } from '../../lib/site';
import { fmtXof } from '../../lib/format';
import { Field, SectionHead } from '../ui-kit';
import { useItems } from './Lists';
import { FeeNotice } from './Pricing';

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$/;
export const PHONE_RE = /^\+?[0-9 ().-]{8,20}$/;

export function validateContact(f: any, phoneRequired = true) {
  const e: Record<string, string> = {};
  if (!f.name?.trim()) e.name = 'required';
  if (!f.email?.trim()) e.email = 'required'; else if (!EMAIL_RE.test(f.email.trim())) e.email = 'invalid_email';
  if (!f.phone?.trim()) { if (phoneRequired) e.phone = 'required'; } else if (!PHONE_RE.test(f.phone.trim())) e.phone = 'invalid_phone';
  return e;
}

const applies = (ids: string[] | undefined, id?: string) => !ids?.length || (id != null && ids.includes(id));

function Choice({ active, onClick, children, testid, type = 'radio' }: any) {
  return (
    <button type="button" data-testid={testid} onClick={onClick} aria-pressed={active}
      className={`text-left rounded-2xl border-2 px-4 py-3 transition-colors ${active ? 'border-ev-orange bg-orange-50/60' : 'border-slate-200 hover:border-ev-sky bg-white'}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 w-4 h-4 shrink-0 border-2 ${type === 'radio' ? 'rounded-full' : 'rounded'} ${active ? 'border-ev-orange bg-ev-orange' : 'border-slate-300'}`} />
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </button>
  );
}

function Summary({ calc, loading }: any) {
  const { t } = useTranslation();
  if (!calc) return null;
  if (calc.on_quote) return (
    <div data-testid="quote-on-quote-notice" className="space-y-3">
      <p className="text-sky-100 text-sm">{t('quote.on_quote_notice', { name: calc.destination?.name })}</p>
    </div>
  );
  const Row = ({ label, value, testid, strong = false }: any) => <div className={`flex justify-between gap-3 text-sm ${strong ? 'font-bold text-white' : 'text-sky-100'}`}><span>{label}</span><span data-testid={testid}>{value}</span></div>;
  return (
    <div className="space-y-3">
      <Row label={t('quote.base')} value={fmtXof(calc.base)} testid="quote-base" />
      {calc.package && <Row label={`${t('quote.package')} ${calc.package.name}`} value={`+ ${fmtXof(calc.package.extra)}`} />}
      {calc.options.map((o: any) => <Row key={o.id} label={o.name} value={`+ ${fmtXof(o.price)}`} />)}
      <div className="border-t border-white/10 pt-3"><Row label={t('quote.subtotal')} value={fmtXof(calc.subtotal)} testid="quote-subtotal" strong /></div>
      {calc.promotions.map((p: any) => <Row key={p.id} label={<span className="inline-flex items-center gap-1 text-ev-orange"><Tag className="w-3.5 h-3.5" />{p.name}</span>} value={`- ${fmtXof(p.amount)}`} />)}
      <div className="border-t border-white/10 pt-4 flex items-end justify-between">
        <span className="text-sm text-sky-100">{t('quote.total')}</span>
        <span data-testid="quote-total" className="font-heading text-2xl sm:text-3xl font-black text-ev-sky">{loading ? <Loader2 className="w-6 h-6 animate-spin" /> : fmtXof(calc.total)}</span>
      </div>
      {calc.conversions?.map((c: any) => <p key={c.code} className="text-right text-xs text-sky-200/70">≈ {c.amount.toLocaleString()} {c.symbol}</p>)}
      {calc.installment && calc.installment.count > 1 && (
        <div className="bg-white/5 rounded-xl p-4" data-testid="quote-installments">
          <p className="text-xs font-bold uppercase tracking-wider text-ev-orange mb-2">{calc.installment.name}</p>
          {calc.installment.amounts.map((a: number, i: number) => <Row key={i} label={t('quote.installment_n', { n: i + 1 })} value={fmtXof(a)} testid={`quote-installment-${i}`} />)}
        </div>
      )}
    </div>
  );
}

export function QuoteCalculator({ d }: any) {
  const { t } = useTranslation();
  const { lang } = useSite();
  const [params] = useSearchParams();
  const destinations = useItems('destination');
  const packages = useItems('package');
  const options = useItems('option');
  const plans = useItems('installment');
  const [sel, setSel] = useState<any>({ destination_id: params.get('destination') || '', package_id: '', option_ids: [], installment_id: '', promo_code: '' });
  const [promoInput, setPromoInput] = useState('');
  const [calc, setCalc] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  const dest = destinations.find((x) => x.id === sel.destination_id);
  const onQuote = dest?.pricing_mode === 'quote';
  const pkgs = useMemo(() => packages.filter((p) => applies(p.destinations, sel.destination_id)), [packages, sel.destination_id]);
  const opts = useMemo(() => options.filter((o) => applies(o.destinations, sel.destination_id)), [options, sel.destination_id]);
  const pls = useMemo(() => [...plans].sort((a, b) => a.count - b.count).filter((p) => applies(p.packages, sel.package_id || pkgs[0]?.id)), [plans, sel.package_id, pkgs]);

  useEffect(() => { if (!sel.destination_id && destinations.length) setSel((s: any) => ({ ...s, destination_id: destinations[0].id })); }, [destinations, sel.destination_id]);
  useEffect(() => {
    if (!sel.destination_id) return;
    setLoading(true);
    const h = setTimeout(() => api.post('/public/quote/calculate', { ...sel, lang }).then((r) => setCalc(r.data)).finally(() => setLoading(false)), 150);
    return () => clearTimeout(h);
  }, [sel, lang]);

  const toggleOpt = (id: string) => setSel((s: any) => ({ ...s, option_ids: s.option_ids.includes(id) ? s.option_ids.filter((x: string) => x !== id) : [...s.option_ids, id] }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateContact(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setSubmitting(true);
    try {
      const r = await api.post('/public/quotes', { ...sel, ...form, lang });
      setResult(r.data);
    } catch (err) {
      setErrors({ ...errFields(err), ...(errCode(err) !== 'validation' ? { form: errCode(err) } : {}) });
    } finally { setSubmitting(false); }
  };

  if (result) return (
    <section className="py-16 md:py-24"><div className="container-x max-w-2xl">
      <div data-testid="quote-success" className="card p-10 text-center animate-rise">
        <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-4" />
        <h2 className="h2">{t(result.status === 'quote_requested' ? 'quote.success_requested' : 'quote.success_title')}</h2>
        <p className="mt-4 text-slate-500">{t('quote.your_ref')}</p>
        <p data-testid="quote-reference" className="font-heading text-3xl font-black text-ev-orange mt-1">{result.ref}</p>
        {result.calculation?.total != null && <p className="mt-4 text-ev-blue font-bold">{t('quote.total')}: {fmtXof(result.calculation.total)}</p>}
        <p className="mt-4 text-sm text-slate-500">{t('quote.success_text')}</p>
      </div>
    </div></section>
  );

  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });
  return (
    <section data-testid="section-quote" className="py-16 md:py-24">
      <div className="container-x">
        <SectionHead title={d.title} subtitle={d.text} />
        <form onSubmit={submit} noValidate className="grid gap-8 grid-cols-1 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start">
          <div className="bg-gradient-to-br from-white to-slate-50 border border-slate-200 rounded-3xl p-5 sm:p-8 shadow-xl space-y-8">
            <div>
              <h3 className="font-heading font-bold text-ev-blue mb-3">1. {t('quote.destination')}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {destinations.map((x) => (
                  <Choice key={x.id} testid={`quote-destination-${x.slug}`} active={sel.destination_id === x.id} onClick={() => setSel({ ...sel, destination_id: x.id, option_ids: [], package_id: '' })}>
                    <div className="font-bold text-slate-800">{x.name}</div>
                    <div className="text-xs text-slate-500">{x.pricing_mode === 'quote' ? t('pricing.on_quote') : fmtXof(x.price)}</div>
                  </Choice>
                ))}
              </div>
            </div>
            {!onQuote && (
              <>
                {pkgs.length > 0 && <div>
                  <h3 className="font-heading font-bold text-ev-blue mb-3">2. {t('quote.package')}</h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {pkgs.map((p, i) => (
                      <Choice key={p.id} testid={`quote-package-${i}`} active={(sel.package_id || pkgs[0]?.id) === p.id} onClick={() => setSel({ ...sel, package_id: p.id, installment_id: '' })}>
                        <div className="flex justify-between gap-2"><span className="font-bold text-slate-800">{p.name}</span><span className="text-xs font-bold text-ev-orange">{Number(p.extra) ? `+ ${fmtXof(p.extra)}` : t('pricing.base_price')}</span></div>
                        <div className="text-xs text-slate-500 mt-1">{p.description}</div>
                      </Choice>
                    ))}
                  </div>
                </div>}
                {opts.length > 0 && <div>
                  <h3 className="font-heading font-bold text-ev-blue mb-3">3. {t('quote.options')}</h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {opts.map((o, i) => (
                      <Choice key={o.id} type="checkbox" testid={`quote-option-${i}`} active={sel.option_ids.includes(o.id)} onClick={() => toggleOpt(o.id)}>
                        <div className="flex justify-between gap-2"><span className="font-bold text-slate-800">{o.name}</span><span className="text-xs font-bold text-ev-orange">+ {fmtXof(o.price)}</span></div>
                        <div className="text-xs text-slate-500 mt-1">{o.description}</div>
                      </Choice>
                    ))}
                  </div>
                </div>}
                {pls.length > 0 && <div>
                  <h3 className="font-heading font-bold text-ev-blue mb-3">4. {t('quote.payment')}</h3>
                  <div className="flex flex-wrap gap-3">
                    {pls.map((p, i) => <Choice key={p.id} testid={`quote-installment-plan-${i}`} active={(calc?.installment?.id || pls[0]?.id) === p.id} onClick={() => setSel({ ...sel, installment_id: p.id })}><span className="font-bold text-slate-800 text-sm">{p.name}</span></Choice>)}
                  </div>
                </div>}
                <div>
                  <h3 className="font-heading font-bold text-ev-blue mb-3">5. {t('quote.promo')}</h3>
                  <div className="flex gap-2 max-w-md">
                    <input data-testid="quote-promo-input" className="input uppercase" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder={t('quote.promo_placeholder')} />
                    <button type="button" data-testid="quote-promo-apply" className="btn-blue" onClick={() => setSel({ ...sel, promo_code: promoInput })}>{t('quote.apply')}</button>
                  </div>
                  {calc?.promo_code_valid === false && <p data-testid="quote-promo-invalid" className="text-xs text-red-600 mt-1">{t('quote.promo_invalid')}</p>}
                  {calc?.promo_code_valid === true && <p data-testid="quote-promo-valid" className="text-xs text-emerald-600 mt-1">{t('quote.promo_applied')}</p>}
                </div>
              </>
            )}
            <div>
              <h3 className="font-heading font-bold text-ev-blue mb-3">{onQuote ? '2' : '6'}. {t('quote.your_details')}</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label={t('form.name')} error={errors.name} testid="quote-name"><input data-testid="quote-name-input" className={`input ${errors.name ? 'input-err' : ''}`} value={form.name} onChange={set('name')} /></Field>
                <Field label={t('form.phone')} error={errors.phone} testid="quote-phone"><input data-testid="quote-phone-input" className={`input ${errors.phone ? 'input-err' : ''}`} value={form.phone} onChange={set('phone')} placeholder="+225 ..." /></Field>
                <div className="sm:col-span-2"><Field label={t('form.email')} error={errors.email} testid="quote-email"><input data-testid="quote-email-input" type="email" className={`input ${errors.email ? 'input-err' : ''}`} value={form.email} onChange={set('email')} /></Field></div>
                <div className="sm:col-span-2"><Field label={t('form.message_optional')}><textarea data-testid="quote-message-input" rows={3} className="input" value={form.message} onChange={set('message')} /></Field></div>
              </div>
            </div>
          </div>
          <aside className="lg:sticky lg:top-28 space-y-4">
            <div className="bg-ev-navy text-white rounded-3xl p-6 sm:p-7 shadow-xl" data-testid="quote-summary">
              <p className="eyebrow mb-4">{t('quote.summary')}</p>
              <h3 className="font-heading text-xl font-black mb-5">{dest?.name}</h3>
              <Summary calc={calc} loading={loading} />
              {errors.form && <p data-testid="quote-form-error" className="mt-4 text-sm text-red-300">{t(`errors.${errors.form}`)}</p>}
              <button data-testid="quote-submit-button" type="submit" disabled={submitting} className="btn-orange w-full mt-6">{submitting && <Loader2 className="w-4 h-4 animate-spin" />}{onQuote ? t('quote.submit_request') : t('quote.submit')}</button>
            </div>
            <FeeNotice />
          </aside>
        </form>
      </div>
    </section>
  );
}
