import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import db from './config/database';
import { specs } from './config/swagger';
import errorHandler from './middleware/error.middleware';
import authRoutes from './routes/auth.routes';
import walletRoutes from './routes/wallet.routes';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Liveness plus a DB round-trip, used by the Docker HEALTHCHECK and the CI smoke test.
app.get('/health', async (_req, res) => {
  try {
    await db.raw('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'down' });
  }
});

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.RATE_LIMIT_MAX ?? 100),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  }),
);

app.use('/api/auth', authRoutes);
app.use('/api/wallets', walletRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: 'Not found' });
});

app.use(errorHandler);

export default app;
