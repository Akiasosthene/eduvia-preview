import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, TOKEN_KEY } from './api';

type AuthCtx = {
  user: any; ready: boolean;
  setSession: (token: string, user: any) => void;
  logout: () => void;
  saveLang: (lang: string) => void;
};
const Ctx = createContext<AuthCtx>(null as any);
export const CMS_ROLES = ['admin', 'editor'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes('session_id=') || !localStorage.getItem(TOKEN_KEY)) { setReady(true); return; }
    api.get('/auth/me').then((r) => setUser(r.data)).catch(() => localStorage.removeItem(TOKEN_KEY)).finally(() => setReady(true));
  }, []);

  const setSession = useCallback((token: string, u: any) => { localStorage.setItem(TOKEN_KEY, token); setUser(u); setReady(true); }, []);
  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); sessionStorage.clear(); setUser(null); }, []);
  const saveLang = useCallback((lang: string) => {
    if (localStorage.getItem(TOKEN_KEY)) api.patch('/auth/me', { lang }).catch(() => undefined);
  }, []);

  return <Ctx.Provider value={{ user, ready, setSession, logout, saveLang }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
