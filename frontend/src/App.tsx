import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams, Outlet } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from 'sonner';
import i18n from './i18n';
import { AuthProvider } from './lib/auth';
import { SiteProvider } from './lib/site';
import { LANGS, Lang, APP_SLUGS } from './lib/routes';
import { PREVIEW_KEY } from './lib/api';
import { Spinner } from './components/ui-kit';
import PublicLayout from './components/public/Layout';
import PageView from './pages/PageView';
import AuthCallback from './pages/AuthCallback';

const DestinationPage = lazy(() => import('./pages/DestinationPage'));
const BlogPostPage = lazy(() => import('./pages/BlogPostPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const PortalApp = lazy(() => import('./portal/PortalApp'));
const ResetPage = lazy(() => import('./pages/ResetPage'));
const AdminApp = lazy(() => import('./admin/AdminApp'));

export const LANG_KEY = 'eduvia_lang';
const savedLang = (): Lang => (localStorage.getItem(LANG_KEY) as Lang) === 'en' ? 'en' : 'fr';

function LangRoot() {
  const { lang } = useParams();
  const location = useLocation();
  const valid = LANGS.includes(lang as Lang);
  useEffect(() => {
    if (!valid) return;
    if (i18n.language !== lang) i18n.changeLanguage(lang);
    localStorage.setItem(LANG_KEY, lang as string);
    document.documentElement.lang = lang as string;
  }, [lang, valid]);
  if (!valid) return <Navigate to={`/${savedLang()}${location.pathname}${location.search}`} replace />;
  return <SiteProvider lang={lang as Lang}><Outlet /></SiteProvider>;
}

const appRoutes = (name: string, element: React.ReactNode, sub = '') => LANGS.map((l) => <Route key={name + l} path={APP_SLUGS[name][l] + sub} element={element} />);

function AppRouter() {
  const location = useLocation();
  if (new URLSearchParams(location.search).get('preview') === '1') sessionStorage.setItem(PREVIEW_KEY, '1');
  if (location.hash?.includes('session_id=')) return <AuthCallback />;
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/" element={<Navigate to={`/${savedLang()}/`} replace />} />
        <Route path="/:lang" element={<LangRoot />}>
          <Route path="admin/*" element={<AdminApp />} />
          <Route element={<PublicLayout />}>
            <Route index element={<PageView />} />
            {appRoutes('login', <LoginPage />)}
            {appRoutes('register', <RegisterPage />)}
            {appRoutes('dashboard', <PortalApp />, '/*')}
            {appRoutes('reset', <ResetPage />)}
            <Route path="destinations/:slug" element={<DestinationPage />} />
            <Route path="blog/:slug" element={<BlogPostPage />} />
            <Route path="*" element={<PageView />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRouter />
        </BrowserRouter>
        <Toaster position="top-center" richColors />
      </AuthProvider>
    </HelmetProvider>
  );
}
