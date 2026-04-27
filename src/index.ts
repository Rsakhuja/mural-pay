import './config'; // validate env vars on startup
import express from 'express';
import { config } from './config';
import productsRouter from './routes/products';
import ordersRouter from './routes/orders';
import webhooksRouter from './routes/webhooks';
import merchantRouter from './routes/merchant';
import { pollTransactions } from './services/paymentService';
import { pollPendingWithdrawals } from './services/withdrawalService';
import { expireStaleOrders } from './services/orderService';
import { searchTransactions } from './services/muralClient';

const app = express();
app.use(express.json());

// Routes
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/webhooks', webhooksRouter);
app.use('/api/merchant', merchantRouter);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Background pollers
let lastPolledTxId: string | undefined;

async function runTransactionPoll() {
  try {
    const result = await searchTransactions(config.MURAL_ACCOUNT_ID, 50);
    const matched = await pollTransactions(result.results);
    if (matched > 0) {
      console.log(`[poller] Matched ${matched} deposit(s) from transaction poll`);
    }
    lastPolledTxId = result.nextId;
  } catch (err) {
    console.error('[poller] Transaction poll error:', err);
  }
}

async function runWithdrawalPoll() {
  try {
    await pollPendingWithdrawals();
  } catch (err) {
    console.error('[poller] Withdrawal poll error:', err);
  }
}

async function runExpiry() {
  try {
    await expireStaleOrders();
  } catch (err) {
    console.error('[poller] Order expiry error:', err);
  }
}

app.listen(config.PORT, () => {
  console.log(`Mural Pay marketplace backend running on port ${config.PORT}`);

  // Poll for unmatched deposits every 30s (webhook fallback)
  setInterval(runTransactionPoll, 30_000);

  // Refresh withdrawal statuses every 60s
  setInterval(runWithdrawalPoll, 60_000);

  // Expire pending orders past their deadline every 5 minutes
  setInterval(runExpiry, 5 * 60_000);

  // Run once at startup
  runTransactionPoll();
  runWithdrawalPoll();
});

export default app;
