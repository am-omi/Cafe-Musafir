import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import env from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimits.js';
import routes from './routes/index.js';

const CLIENT_BUILD_PATH = fileURLToPath(new URL('../../frontend/dist', import.meta.url));

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(cors({ origin: env.clientUrl, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiLimiter, routes);

  if (env.isProduction) {
    app.use(express.static(CLIENT_BUILD_PATH));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(CLIENT_BUILD_PATH, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
