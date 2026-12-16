import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Briefcase, GraduationCap, Home, Loader2 } from 'lucide-react';
import { api, errCode, errFields } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useSite } from '../lib/site';
import { appPath } from '../lib/routes';
import { Field } from '../components/ui-kit';
import Seo from '../components/public/Seo';
import { AuthShell, GoogleButton } from './LoginPage';
import { EMAIL_RE } from '../components/sections/QuoteCalculator';

const PROFILES = [{ k: 'student', I: GraduationCap }, { k: 'worker', I: Briefcase }, { k: 'pr', I: Home }];

export default function RegisterPage() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const { user, setSession } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', profile_type: 'student', registration_type: 'university' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) navigate(appPath('dashboard', lang), { replace: true }); }, [user, lang, navigate]);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!f.name.trim()) v.name = 'required';
    if (!EMAIL_RE.test(f.email.trim())) v.email = 'invalid_email';
    if (f.password.length < 8) v.password = 'password_too_short';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const r = await api.post('/auth/register', { ...f, lang });
      setSession(r.data.token, r.data.user);
    } catch (err) {
      setErrors({ ...errFields(err), form: errCode(err) === 'validation' ? '' : errCode(err) });
    } finally { setBusy(false); }
  };
  return (
    <AuthShell testid="register-page" title={t('auth.register_title')} subtitle={t('auth.register_subtitle')}>
      <Seo title={t('auth.register_title')} alternates={{ fr: appPath('register', 'fr'), en: appPath('register', 'en') }} />
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <p className="label">{t('auth.profile_type')}</p>
          <div className="grid grid-cols-3 gap-2">
            {PROFILES.map(({ k, I }) => (
              <button type="button" key={k} data-testid={`register-profile-${k}`} onClick={() => setF({ ...f, profile_type: k })}
                className={`rounded-2xl border-2 p-3 text-xs font-bold flex flex-col items-center gap-1.5 transition-colors ${f.profile_type === k ? 'border-ev-orange bg-orange-50 text-ev-blue' : 'border-slate-200 text-slate-600 hover:border-ev-sky'}`}>
                <I className="w-5 h-5" />{t(`auth.profile_${k}`)}
              </button>
            ))}
          </div>
        </div>
        {f.profile_type === 'student' && (
          <div>
            <p className="label">{t('auth.registration_type')}</p>
            <div className="grid grid-cols-2 gap-2">
              {['university', 'training'].map((k) => (
                <button type="button" key={k} data-testid={`register-type-${k}`} onClick={() => setF({ ...f, registration_type: k })}
                  className={`rounded-xl border-2 px-3 py-2.5 text-xs font-bold transition-colors ${f.registration_type === k ? 'border-ev-blue bg-sky-50 text-ev-blue' : 'border-slate-200 text-slate-600'}`}>{t(`auth.registration_${k}`)}</button>
              ))}
            </div>
          </div>
        )}
        <Field label={t('form.name')} error={errors.name} testid="register-name"><input data-testid="register-name-input" className={`input ${errors.name ? 'input-err' : ''}`} value={f.name} onChange={set('name')} /></Field>
        <Field label={t('form.email')} error={errors.email} testid="register-email"><input data-testid="register-email-input" type="email" className={`input ${errors.email ? 'input-err' : ''}`} value={f.email} onChange={set('email')} /></Field>
        <Field label={t('form.phone_optional')} error={errors.phone}><input data-testid="register-phone-input" className="input" value={f.phone} onChange={set('phone')} /></Field>
        <Field label={t('form.password')} error={errors.password} testid="register-password"><input data-testid="register-password-input" type="password" className={`input ${errors.password ? 'input-err' : ''}`} value={f.password} onChange={set('password')} /></Field>
        {errors.form && <p data-testid="register-error" className="text-sm font-semibold text-red-600 bg-red-50 rounded-xl px-4 py-3">{t(`errors.${errors.form}`)}</p>}
        <button data-testid="register-submit-button" disabled={busy} className="btn-orange w-full">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('auth.create_account')}</button>
      </form>
      <GoogleButton />
      <p className="text-sm text-slate-500 mt-6 text-center">{t('auth.have_account')} <Link to={appPath('login', lang)} className="font-bold text-ev-blue">{t('auth.login')}</Link></p>
    </AuthShell>
  );
}
