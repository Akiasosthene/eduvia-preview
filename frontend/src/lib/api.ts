import axios from 'axios';

export const BACKEND = process.env.REACT_APP_BACKEND_URL || '';
export const TOKEN_KEY = 'eduvia_token';
export const PREVIEW_KEY = 'eduvia_preview';

export const api = axios.create({ baseURL: `${BACKEND}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (token && sessionStorage.getItem(PREVIEW_KEY) === '1') config.params = { ...(config.params || {}), preview: 1 };
  return config;
});

export const mediaUrl = (u?: string) => (!u ? '' : /^https?:\/\//.test(u) ? u : `${BACKEND}${u}`);

export const errCode = (e: any): string => e?.response?.data?.detail?.code || 'generic';
export const errFields = (e: any): Record<string, string> => e?.response?.data?.detail?.fields || {};

export const isPreview = () => sessionStorage.getItem(PREVIEW_KEY) === '1';

/** Fetch a protected file with the bearer token and open it (private docs, PDFs). */
export async function openProtected(path: string, filename?: string) {
  const r = await api.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(r.data);
  const a = document.createElement('a');
  a.href = url;
  if (filename) a.download = filename; else a.target = '_blank';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
