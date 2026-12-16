const { createProxyMiddleware } = require('http-proxy-middleware');

const BACKEND = 'http://localhost:8001';

// HTML navigations are rendered by the backend (/api/render) so crawlers get localized title/meta/hreflang.
const isPageLoad = (pathname, req) =>
  req.method === 'GET' &&
  !req.headers['x-raw-index'] &&
  (req.headers.accept || '').includes('text/html') &&
  !/^\/(api|static|sockjs-node|ws)(\/|$)/.test(pathname) &&
  !pathname.split('/').pop().includes('.');

module.exports = function (app) {
  app.use('/sitemap.xml', createProxyMiddleware({ target: BACKEND, changeOrigin: false, pathRewrite: () => '/api/sitemap.xml' }));
  app.use(createProxyMiddleware(isPageLoad, {
    target: BACKEND,
    changeOrigin: false,
    pathRewrite: (path, req) => {
      const host = req.headers['x-forwarded-host'] || req.headers.host || '';
      const proto = (req.headers['x-forwarded-proto'] || 'https').split(',')[0];
      return `/api/render?path=${encodeURIComponent(path)}&host=${encodeURIComponent(host)}&proto=${proto}`;
    },
  }));
};
