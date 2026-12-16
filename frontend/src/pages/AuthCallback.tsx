import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth, CMS_ROLES } from '../lib/auth';
import { appPath, Lang } from '../lib/routes';
import { Spinner } from '../components/ui-kit';

export default function AuthCallback() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const lang = (window.location.pathname.split('/')[1] === 'en' ? 'en' : 'fr') as Lang;
    const m = /session_id=([^&]+)/.exec(window.location.hash);
    api.post('/auth/google', { session_id: m ? m[1] : '' })
      .then((r) => {
        setSession(r.data.token, r.data.user);
        window.history.replaceState(null, '', window.location.pathname);
        navigate(CMS_ROLES.includes(r.data.user.role) ? `/${lang}/admin` : appPath('dashboard', lang), { replace: true });
      })
      .catch(() => navigate(`${appPath('login', lang)}?error=google`, { replace: true }));
  }, [navigate, setSession]);
  return <Spinner />;
}
