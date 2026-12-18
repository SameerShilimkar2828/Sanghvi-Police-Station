'use strict';
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const multer = require('multer');
const { ApiError } = require('./validate');
const { bootstrapAdmin, seedDemo } = require('./seed');

function createApp() {
  const app = express();
  if (process.env.TRUST_PROXY) app.set('trust proxy', parseInt(process.env.TRUST_PROXY, 10) || 1);
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], styleSrc: ["'self'", "'unsafe-inline'"], scriptSrc: ["'self'"], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"] } },
  }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/public', require('./routes/public'));
  app.use('/api/staff', require('./routes/staff'));
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'NOT_FOUND' }));

  const pub = path.join(__dirname, '..', 'public');
  app.use(express.static(pub, { setHeaders: (res, p) => { if (/sw\.js$|index\.html$|manifest/.test(p)) res.set('Cache-Control', 'no-cache'); } }));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(pub, 'index.html')));

  app.use((err, req, res, next) => {
    if (err instanceof ApiError) return res.status(err.status).json({ error: err.code, details: err.details });
    if (err instanceof multer.MulterError) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_BIG' : 'TOO_MANY_FILES' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'BAD_JSON' });
    console.error(err);
    res.status(500).json({ error: 'SERVER_ERROR' });
  });
  return app;
}

bootstrapAdmin();
if (process.env.SEED_DEMO === '1') seedDemo();

if (require.main === module) {
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => console.log(`Sanghvi Police complaint app running on http://localhost:${port}`));
}
module.exports = { createApp };
