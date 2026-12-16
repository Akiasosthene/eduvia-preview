import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSite } from '../../lib/site';
import { useAuth } from '../../lib/auth';
import { LANGS, Lang, swapLangPath } from '../../lib/routes';

export default function LangSwitch({ dark = false }: { dark?: boolean }) {
  const { alternates } = useSite() || ({} as any);
  const { saveLang } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const current = location.pathname.split('/')[1] as Lang;
  const go = (l: Lang) => {
    if (l === current) return;
    const target = (alternates && alternates[l]) || swapLangPath(location.pathname, l);
    saveLang(l);
    navigate(target + location.search);
  };
  return (
    <div data-testid="lang-switcher" className={`inline-flex items-center rounded-full p-0.5 text-xs font-bold border ${dark ? 'bg-white/10 border-white/20' : 'bg-slate-100 border-slate-200'}`}>
      {LANGS.map((l, i) => (
        <React.Fragment key={l}>
          {i > 0 && <span className={dark ? 'text-white/30' : 'text-slate-300'}>|</span>}
          <button
            data-testid={`lang-switch-${l}`}
            onClick={() => go(l)}
            className={`px-2.5 py-1 rounded-full transition-colors ${l === current ? 'bg-ev-blue text-white' : dark ? 'text-white/80 hover:text-white' : 'text-slate-600 hover:text-ev-blue'}`}
          >
            {l.toUpperCase()}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}
