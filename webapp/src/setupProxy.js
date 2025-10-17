const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = function(app) {
  app.use(
    '/v2',
    createProxyMiddleware({
      target: process.env.REACT_APP_CANTON_URL || 'http://localhost:7575',
      changeOrigin: true,
    })
  );
};
