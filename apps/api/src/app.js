const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { makeAuth } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errorHandler');

// Fábrica de la aplicación: recibe sus dependencias (db y verifyToken) para poder probarla.
function createApp({ db, verifyToken }) {
  const app = express();
  const auth = makeAuth({ db, verifyToken });

  app.use(helmet());
  app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',') }));
  app.use(express.json({ limit: '100kb' }));

  // Limita peticiones por IP (en pruebas se desactiva para no interferir).
  if (process.env.NODE_ENV !== 'test') {
    app.set('trust proxy', 1); // detrás del proxy del hosting (Render, Cloud Run, ...)
    app.use('/api', rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: Number(process.env.RATE_LIMIT_MAX) || 600,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: { code: 'RATE_LIMITED', message: 'Demasiadas peticiones, intenta más tarde' } },
    }));
  }

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'skillbarter-api' }));
  app.use('/api/skills', require('./routes/skills')({ db, auth }));
  app.use('/api/users', require('./routes/users')({ db, auth }));
  app.use('/api/requests', require('./routes/requests')({ db, auth }));
  app.use('/api/sessions', require('./routes/sessions')({ db, auth }));
  app.use('/api/wallet', require('./routes/wallet')({ db, auth }));
  app.use('/api/matches', require('./routes/matches')({ db, auth }));
  app.use('/api/admin', require('./routes/admin')({ db, auth }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };