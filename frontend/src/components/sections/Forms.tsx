import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CalendarCheck, CheckCircle2, Clock, Loader2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { api, errCode, errFields, mediaUrl } from '../../lib/api';
import { useSite } from '../../lib/site';
import { fmtDateTime, fmtDay, fmtTime } from '../../lib/format';
import { Field, SectionHead } from '../ui-kit';
import { validateContact } from './QuoteCalculator';

const CHANNELS = ['in_person', 'phone', 'whatsapp', 'video'];

export function SlotPicker({ days, day, setDay, slot, setSlot, error }: any) {
  const { t } = useTranslation();
  const { lang } = useSite();
  const current = days.find((x: any) => x.date === day);
  return (
    <div>
      <p className="label flex items-center gap-1"><CalendarCheck className="w-4 h-4" />{t('booking.pick_day')}</p>
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1" data-testid="booking-days">
        {days.map((x: any) => (
          <button type="button" key={x.date} data-testid={`booking-day-${x.date}`} disabled={!x.slots.length} onClick={() => { setDay(x.date); setSlot(''); }}
            className={`shrink-0 rounded-2xl px-4 py-2.5 text-sm font-semibold border-2 transition-colors ${day === x.date ? 'border-ev-orange bg-orange-50 text-ev-blue' : 'border-slate-200 bg-white hover:border-ev-sky'} disabled:opacity-40`}>
            {fmtDay(x.date, lang)}
          </button>
        ))}
      </div>
      <p className="label mt-4 flex items-center gap-1"><Clock className="w-4 h-4" />{t('booking.pick_time')}</p>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2" data-testid="booking-slots">
        {(current?.slots || []).map((s: string) => (
          <button type="button" key={s} data-testid={`booking-slot-${s.slice(11, 16).replace(':', '')}`} onClick={() => setSlot(s)}
            className={`rounded-xl py-2 text-sm font-bold border-2 transition-colors ${slot === s ? 'border-ev-blue bg-ev-blue text-white' : 'border-slate-200 bg-white hover:border-ev-sky'}`}>{fmtTime(s, lang)}</button>
        ))}
        {current && !current.slots.length && <p className="col-span-full text-sm text-slate-500">{t('booking.no_slots')}</p>}
      </div>
      {error && <p data-testid="booking-slot-error" className="text-xs text-red-600 mt-2">{t(`errors.${error}`)}</p>}
    </div>
  );
}

export function BookingForm({ d }: any) {
  const { t } = useTranslation();
  const { site, lang } = useSite();
  const [days, setDays] = useState<any[]>([]);
  const [day, setDay] = useState('');
  const [slot, setSlot] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', email: '', destination: '', channel: 'whatsapp', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const load = () => api.get('/public/booking/slots').then((r) => {
    setDays(r.data.days);
    setDay((cur) => cur && r.data.days.some((x: any) => x.date === cur && x.slots.length) ? cur : (r.data.days.find((x: any) => x.slots.length)?.date || ''));
  });
  useEffect(() => { load(); }, []);
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateContact(form);
    if (!slot) v.slot = 'slot_required';
    if (!form.destination) v.destination = 'required';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const r = await api.post('/public/bookings', { ...form, slot, lang });
      setDone(r.data);
    } catch (err) {
      const code = errCode(err);
      if (code === 'slot_unavailable') { setErrors({ slot: 'slot_unavailable' }); toast.error(t('errors.slot_unavailable')); setSlot(''); load(); }
      else setErrors({ ...errFields(err), form: code === 'validation' ? '' : code });
    } finally { setBusy(false); }
  };

  if (done) return (
    <section className="py-16 md:py-24"><div className="container-x max-w-2xl">
      <div data-testid="booking-success" className="card p-10 text-center animate-rise">
        <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-4" />
        <h2 className="h2">{t('booking.success_title')}</h2>
        <p className="mt-3 text-slate-600">{fmtDateTime(done.slot, lang)} — {t(`booking.channel_${done.channel}`)}</p>
        <p className="mt-4 text-slate-500">{t('quote.your_ref')}</p>
        <p data-testid="booking-reference" className="font-heading text-3xl font-black text-ev-orange mt-1">{done.ref}</p>
      </div>
    </div></section>
  );

  return (
    <section data-testid="section-booking" className="py-16 md:py-24 bg-gradient-to-b from-sky-50/70 to-white">
      <div className="container-x grid gap-10 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-start">
        <div className="min-w-0">
          <SectionHead eyebrow={d.eyebrow} title={d.title} subtitle={d.text} />
          {d.image && <img src={mediaUrl(d.image)} alt="" loading="lazy" className="hidden lg:block w-full aspect-[4/3] object-cover rounded-3xl shadow-xl" />}
          <p className="mt-4 text-xs text-slate-400">{t('booking.timezone_note')}</p>
        </div>
        <form onSubmit={submit} noValidate className="card p-5 sm:p-8 space-y-6 min-w-0">
          <SlotPicker days={days} day={day} setDay={setDay} slot={slot} setSlot={setSlot} error={errors.slot} />
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={t('form.name')} error={errors.name} testid="booking-name"><input data-testid="booking-name-input" className={`input ${errors.name ? 'input-err' : ''}`} value={form.name} onChange={set('name')} /></Field>
            <Field label={t('form.phone')} error={errors.phone} testid="booking-phone"><input data-testid="booking-phone-input" className={`input ${errors.phone ? 'input-err' : ''}`} value={form.phone} onChange={set('phone')} /></Field>
            <Field label={t('form.email')} error={errors.email} testid="booking-email"><input data-testid="booking-email-input" type="email" className={`input ${errors.email ? 'input-err' : ''}`} value={form.email} onChange={set('email')} /></Field>
            <Field label={t('booking.destination')} error={errors.destination} testid="booking-destination">
              <select data-testid="booking-destination-select" className={`input ${errors.destination ? 'input-err' : ''}`} value={form.destination} onChange={set('destination')}>
                <option value="">{t('form.choose')}</option>
                {(site?.destinations || []).map((x: any) => <option key={x.id} value={x.name}>{x.name}</option>)}
                <option value={t('booking.undecided')}>{t('booking.undecided')}</option>
              </select>
            </Field>
          </div>
          <div>
            <p className="label">{t('booking.channel')}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CHANNELS.map((c) => <button type="button" key={c} data-testid={`booking-channel-${c}`} onClick={() => setForm({ ...form, channel: c })} className={`rounded-xl py-2.5 text-xs sm:text-sm font-bold border-2 transition-colors ${form.channel === c ? 'border-ev-orange bg-orange-50 text-ev-blue' : 'border-slate-200 hover:border-ev-sky'}`}>{t(`booking.channel_${c}`)}</button>)}
            </div>
          </div>
          <Field label={t('form.message_optional')}><textarea data-testid="booking-message-input" rows={3} className="input" value={form.message} onChange={set('message')} /></Field>
          {errors.form && <p className="text-sm text-red-600" data-testid="booking-form-error">{t(`errors.${errors.form}`)}</p>}
          <button data-testid="booking-submit-button" type="submit" disabled={busy} className="btn-orange w-full">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('booking.submit')}</button>
        </form>
      </div>
    </section>
  );
}

export function ContactForm({ d }: any) {
  const { t } = useTranslation();
  const { site, lang } = useSite();
  const c = site?.settings?.contact || {};
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateContact(form, false);
    if (!form.message.trim()) v.message = 'required';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await api.post('/public/contact', { ...form, lang });
      setSent(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      const code = errCode(err);
      setErrors({ ...errFields(err), form: code === 'validation' ? '' : code });
    } finally { setBusy(false); }
  };
  const Info = ({ icon: I, label, value, href, testid }: any) => value ? (
    <a href={href} data-testid={testid} target={href?.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors">
      <span className="w-11 h-11 rounded-xl bg-ev-orange/15 text-ev-orange flex items-center justify-center shrink-0"><I className="w-5 h-5" /></span>
      <span><span className="block text-xs text-slate-400">{label}</span><span className="font-bold text-white">{value}</span></span>
    </a>
  ) : null;
  return (
    <section data-testid="section-contact" className="py-16 md:py-24">
      <div className="container-x grid gap-8 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-start">
        <div className="bg-ev-navy rounded-3xl p-6 sm:p-8 space-y-3">
          <h3 className="font-heading text-xl font-black text-white mb-4">{t('contact.details')}</h3>
          <Info icon={Phone} label={t('contact.phone')} value={c.phone} href={`tel:${(c.phone || '').replace(/\s/g, '')}`} testid="contact-phone" />
          <Info icon={MessageCircle} label="WhatsApp" value={c.whatsapp} href={`https://wa.me/${c.whatsapp_number}`} testid="contact-whatsapp" />
          <Info icon={Mail} label={t('contact.email')} value={c.email} href={`mailto:${c.email}`} testid="contact-email" />
          <Info icon={MapPin} label={t('contact.address')} value={c.address} href={c.map_url || undefined} testid="contact-address" />
          {c.hours && <p className="text-sm text-slate-400 pt-2">{c.hours}</p>}
        </div>
        <form onSubmit={submit} noValidate className="card p-5 sm:p-8 space-y-4">
          <SectionHead title={d.title} subtitle={d.text} />
          {sent && <p data-testid="contact-success" className="flex items-center gap-2 text-sm font-semibold text-emerald-700 bg-emerald-50 rounded-xl p-4"><CheckCircle2 className="w-5 h-5" />{t('contact.success')}</p>}
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={t('form.name')} error={errors.name} testid="contact-name"><input data-testid="contact-name-input" className={`input ${errors.name ? 'input-err' : ''}`} value={form.name} onChange={set('name')} /></Field>
            <Field label={t('form.email')} error={errors.email} testid="contact-email"><input data-testid="contact-email-input" type="email" className={`input ${errors.email ? 'input-err' : ''}`} value={form.email} onChange={set('email')} /></Field>
            <Field label={t('form.phone_optional')} error={errors.phone} testid="contact-phone"><input data-testid="contact-phone-input" className="input" value={form.phone} onChange={set('phone')} /></Field>
            <Field label={t('form.subject')}><input data-testid="contact-subject-input" className="input" value={form.subject} onChange={set('subject')} /></Field>
          </div>
          <Field label={t('form.message')} error={errors.message} testid="contact-message"><textarea data-testid="contact-message-input" rows={5} className={`input ${errors.message ? 'input-err' : ''}`} value={form.message} onChange={set('message')} /></Field>
          {errors.form && <p data-testid="contact-form-error" className="text-sm text-red-600">{t(`errors.${errors.form}`)}</p>}
          <button data-testid="contact-submit-button" type="submit" disabled={busy} className="btn-orange w-full sm:w-auto">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('contact.send')}</button>
        </form>
      </div>
    </section>
  );
}
