const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = (app) => {
  app.use('/api', createProxyMiddleware({
    target: 'http://localhost:5000',
    changeOrigin: false,
    onProxyReq: (proxyRequest, request) => {
      if (request.headers.origin) {
        proxyRequest.setHeader('Origin', request.headers.origin);
      }
    }
  }));
};