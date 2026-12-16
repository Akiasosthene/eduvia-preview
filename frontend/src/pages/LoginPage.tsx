import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { api, errCode } from '../lib/api';
import { useAuth, CMS_ROLES } from '../lib/auth';
import { useSite } from '../lib/site';
import { appPath } from '../lib/routes';
import { Field } from '../components/ui-kit';
import Seo from '../components/public/Seo';

export function AuthShell({ title, subtitle, children, testid }: any) {
  return (
    <section data-testid={testid} className="min-h-screen pt-32 pb-20 bg-gradient-to-br from-sky-50 via-white to-orange-50/40">
      <div className="container-x max-w-md">
        <div className="card p-6 sm:p-9 animate-rise">
          <h1 className="font-heading text-2xl sm:text-3xl font-black text-ev-blue">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-2 mb-6">{subtitle}</p>}
          {children}
        </div>
      </div>
    </section>
  );
}

export function GoogleButton() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const [enabled, setEnabled] = useState(false);
  useEffect(() => { api.get('/auth/config').then((r) => setEnabled(r.data.google_enabled)); }, []);
  if (!enabled) return null;
  const go = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + appPath('dashboard', lang);
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };
  return (
    <>
      <div className="flex items-center gap-3 my-5 text-xs text-slate-400"><span className="flex-1 h-px bg-slate-200" />{t('auth.or')}<span className="flex-1 h-px bg-slate-200" /></div>
      <button type="button" data-testid="google-login-button" onClick={go} className="btn-outline w-full">
        <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
        {t('auth.google')}
      </button>
    </>
  );
}

export default function LoginPage() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const { user, setSession } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(params.get('error') === 'google' ? 'google_failed' : '');
  const [busy, setBusy] = useState(false);
  const next = params.get('next');
  const home = (u: any) => (next && next.startsWith('/') ? next : CMS_ROLES.includes(u.role) || u.role === 'consultant' ? `/${lang}/admin` : appPath('dashboard', u.lang === 'en' || u.lang === 'fr' ? u.lang : lang));
  useEffect(() => { if (user) navigate(home(user), { replace: true }); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await api.post('/auth/login', { email, password });
      setSession(r.data.token, r.data.user);
    } catch (err) { setError(errCode(err)); } finally { setBusy(false); }
  };
  return (
    <AuthShell testid="login-page" title={t('auth.login_title')} subtitle={t('auth.login_subtitle')}>
      <Seo title={t('auth.login_title')} alternates={{ fr: appPath('login', 'fr'), en: appPath('login', 'en') }} />
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('form.email')}><input data-testid="login-email-input" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label={t('form.password')}><input data-testid="login-password-input" type="password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <p data-testid="login-error" className="text-sm font-semibold text-red-600 bg-red-50 rounded-xl px-4 py-3">{t(`errors.${error}`)}</p>}
        <button data-testid="login-submit-button" disabled={busy} className="btn-orange w-full">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{t('auth.login')}</button>
      </form>
      <Link to={appPath('reset', lang)} data-testid="login-forgot-link" className="block text-center text-sm text-ev-blue mt-4">{t('auth.forgot')}</Link>
      <GoogleButton />
      <p className="text-sm text-slate-500 mt-6 text-center">{t('auth.no_account')} <Link data-testid="login-register-link" to={appPath('register', lang)} className="font-bold text-ev-blue">{t('auth.register')}</Link></p>
    </AuthShell>
  );
}
