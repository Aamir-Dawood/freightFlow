import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerSpec } from './config/swagger';
import { errorHandler } from './middleware/error.middleware';
import { authRouter } from './modules/auth/auth.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { warehousesRouter } from './modules/warehouses/warehouses.routes';
import { inventoryRouter } from './modules/inventory/inventory.routes';
import { ordersRouter } from './modules/orders/orders.routes';
import { invoicesRouter } from './modules/invoices/invoices.routes';

export const app = express();

const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const vercelPreviewRegex = /^https:\/\/freightflow[a-z0-9-]*\.vercel\.app$/i;

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser tools (curl, Postman, health checks)
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized) || vercelPreviewRegex.test(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Root, Health & OpenAPI Docs
app.get('/', (_req, res) => {
  res.json({
    service: 'freightflow-api',
    status: 'ok',
    health: '/api/health',
    docs: '/api/docs',
  });
});
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'freightflow-api', timestamp: new Date().toISOString() });
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Feature Modules
app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/warehouses', warehousesRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/invoices', invoicesRouter);

// Global error handler
app.use(errorHandler);
