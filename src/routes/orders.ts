import { Router } from 'express';
import prisma from '../db/client';
import { createOrder } from '../services/orderService';

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { customerName, items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items must be a non-empty array' });
    }

    for (const item of items) {
      if (!item.productId || typeof item.quantity !== 'number' || item.quantity < 1) {
        return res.status(400).json({ error: 'Each item must have a productId and quantity >= 1' });
      }
    }

    const order = await createOrder({ customerName, items });

    res.status(201).json({
      orderId: order.id,
      customerName: order.customerName,
      walletAddress: order.walletAddress,
      chargedAmount: order.chargedAmount,
      baseTotal: order.baseTotal,
      currency: 'USDC',
      blockchain: 'Polygon (Amoy testnet in sandbox)',
      expiresAt: order.expiresAt,
      status: order.status,
      items: order.items.map((i) => ({
        productId: i.productId,
        productName: i.product.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        subtotal: parseFloat((i.unitPrice * i.quantity).toFixed(2)),
      })),
      instructions: `Please send exactly ${order.chargedAmount} USDC to ${order.walletAddress} on the Polygon network within 30 minutes.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create order';
    res.status(400).json({ error: message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params['id'] },
      include: {
        items: { include: { product: true } },
        payment: true,
        withdrawal: true,
      },
    });

    if (!order) return res.status(404).json({ error: 'Order not found' });

    res.json({
      orderId: order.id,
      customerName: order.customerName,
      status: order.status,
      walletAddress: order.walletAddress,
      chargedAmount: order.chargedAmount,
      baseTotal: order.baseTotal,
      currency: 'USDC',
      expiresAt: order.expiresAt,
      createdAt: order.createdAt,
      items: order.items.map((i) => ({
        productId: i.productId,
        productName: i.product.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        subtotal: parseFloat((i.unitPrice * i.quantity).toFixed(2)),
      })),
      payment: order.payment
        ? {
            txHash: order.payment.txHash,
            amountReceived: order.payment.amountReceived,
            receivedAt: order.payment.receivedAt,
          }
        : null,
      withdrawal: order.withdrawal
        ? {
            status: order.withdrawal.status,
            usdcAmount: order.withdrawal.usdcAmount,
            copAmount: order.withdrawal.copAmount,
            exchangeRate: order.withdrawal.exchangeRate,
          }
        : null,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

export default router;
