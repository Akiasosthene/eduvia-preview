import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2 } from 'lucide-react';
import { api, errCode } from '../lib/api';
import { useSite } from '../lib/site';
import { appPath } from '../lib/routes';
import { Field } from '../components/ui-kit';
import { AuthShell } from './LoginPage';

export default function ResetPage() {
  const { t } = useTranslation();
  const { lang } = useSite();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [value, setValue] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    try {
      if (token) await api.post('/auth/reset', { token, password: value });
      else await api.post('/auth/forgot', { email: value, lang });
      setDone(true);
    } catch (err: any) { setError(err?.response?.data?.detail?.fields?.password || errCode(err)); }
  };
  return (
    <AuthShell testid="reset-page" title={t(token ? 'auth.reset_title' : 'auth.forgot_title')} subtitle={t(token ? 'auth.reset_subtitle' : 'auth.forgot_subtitle')}>
      {done ? (
        <div data-testid="reset-done" className="text-sm text-emerald-700 bg-emerald-50 rounded-xl p-4 flex gap-2"><CheckCircle2 className="w-5 h-5 shrink-0" />{t(token ? 'auth.reset_done' : 'auth.forgot_done')}</div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label={t(token ? 'form.password' : 'form.email')}><input data-testid="reset-input" type={token ? 'password' : 'email'} required className="input" value={value} onChange={(e) => setValue(e.target.value)} /></Field>
          {error && <p data-testid="reset-error" className="text-sm font-semibold text-red-600 bg-red-50 rounded-xl px-4 py-3">{t(`errors.${error}`)}</p>}
          <button data-testid="reset-submit-button" className="btn-orange w-full">{t(token ? 'auth.reset_submit' : 'auth.forgot_submit')}</button>
        </form>
      )}
      <Link to={appPath('login', lang)} className="block text-center text-sm text-ev-blue mt-6">{t('auth.login')}</Link>
    </AuthShell>
  );
}
