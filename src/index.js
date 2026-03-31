import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config.js';
import { ensureTables } from './azure/tables.js';
import { ensureContainer } from './azure/blob.js';
import { productsRouter } from './routes/products.js';
import { customersRouter } from './routes/customers.js';
import { ordersRouter } from './routes/orders.js';
import { checkoutRouter } from './routes/checkout.js';

const app = express();

app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (config.corsOrigins.includes('*')) return cb(null, true);
      if (config.corsOrigins.includes(origin)) return cb(null, true);
      return cb(new Error('CORS not allowed'));
    }
  })
);

app.get('/api/health', (req, res) => res.json({ ok: true }));

const tableClients = await ensureTables();
await ensureContainer();

app.use('/api/products', productsRouter(tableClients));
app.use('/api/customers', customersRouter(tableClients));
app.use('/api/orders', ordersRouter(tableClients));
app.use('/api/checkout', checkoutRouter(tableClients));

app.use((err, req, res, next) => {
  const status = Number(err.status || 500);
  const payload = {
    error: err.message || 'Internal error'
  };
  if (err.details !== undefined) payload.details = err.details;
  res.status(status).json(payload);
});

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
  console.log(`Blob container ensured: ${config.azure.blobContainerName}`);
});
