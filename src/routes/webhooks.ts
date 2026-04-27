import { Router } from 'express';
import { handleWebhookCredit } from '../services/paymentService';
import type { MuralWebhookEvent } from '../types/mural';

const router = Router();

router.post('/mural', async (req, res) => {
  try {
    const event = req.body as MuralWebhookEvent;

    if (!event || !event.type) {
      return res.status(400).json({ error: 'Invalid webhook payload' });
    }

    // Acknowledge immediately so Mural doesn't retry
    res.status(200).json({ received: true });

    if (event.type === 'mural_account_balance_activity' && event.payload?.type === 'account_credited') {
      const matched = await handleWebhookCredit(event.payload);
      if (!matched) {
        console.warn(
          `Unmatched deposit: ${event.payload.tokenAmount.tokenAmount} ${event.payload.tokenAmount.tokenSymbol} (txId: ${event.payload.transactionId})`
        );
      }
    }
  } catch (err) {
    console.error('Webhook processing error:', err);
    // Response already sent above; nothing to do
  }
});

export default router;
