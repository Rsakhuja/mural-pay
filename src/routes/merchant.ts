import { Router } from 'express';
import prisma from '../db/client';
import { refreshWithdrawalStatus } from '../services/withdrawalService';

const router = Router();

// GET /api/merchant/orders
router.get('/orders', async (req, res) => {
  try {
    const { status, page = '1', limit = '20' } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where = status ? { status: status as string } : {};

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: { payment: true, withdrawal: true, items: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.order.count({ where }),
    ]);

    res.json({
      orders: orders.map((o) => ({
        orderId: o.id,
        customerName: o.customerName,
        status: o.status,
        chargedAmount: o.chargedAmount,
        baseTotal: o.baseTotal,
        createdAt: o.createdAt,
        expiresAt: o.expiresAt,
        paymentReceived: !!o.payment,
        paymentAmount: o.payment?.amountReceived ?? null,
        paymentReceivedAt: o.payment?.receivedAt ?? null,
        withdrawalStatus: o.withdrawal?.status ?? null,
        copAmount: o.withdrawal?.copAmount ?? null,
      })),
      pagination: {
        total,
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        pages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// GET /api/merchant/orders/:id
router.get('/orders/:id', async (req, res) => {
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
      createdAt: order.createdAt,
      expiresAt: order.expiresAt,
      items: order.items.map((i) => ({
        productId: i.productId,
        productName: i.product.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        subtotal: parseFloat((i.unitPrice * i.quantity).toFixed(2)),
      })),
      payment: order.payment
        ? {
            muralTxId: order.payment.muralTxId,
            txHash: order.payment.txHash,
            amountReceived: order.payment.amountReceived,
            receivedAt: order.payment.receivedAt,
          }
        : null,
      withdrawal: order.withdrawal
        ? {
            muralPayoutId: order.withdrawal.muralPayoutId,
            status: order.withdrawal.status,
            usdcAmount: order.withdrawal.usdcAmount,
            copAmount: order.withdrawal.copAmount,
            exchangeRate: order.withdrawal.exchangeRate,
            createdAt: order.withdrawal.createdAt,
            updatedAt: order.withdrawal.updatedAt,
          }
        : null,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

// GET /api/merchant/withdrawals
router.get('/withdrawals', async (req, res) => {
  try {
    const { status, page = '1', limit = '20' } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where = status ? { status: status as string } : {};

    const [withdrawals, total] = await Promise.all([
      prisma.withdrawal.findMany({
        where,
        include: { order: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.withdrawal.count({ where }),
    ]);

    res.json({
      withdrawals: withdrawals.map((w) => ({
        withdrawalId: w.id,
        orderId: w.orderId,
        muralPayoutId: w.muralPayoutId,
        status: w.status,
        usdcAmount: w.usdcAmount,
        copAmount: w.copAmount,
        exchangeRate: w.exchangeRate,
        createdAt: w.createdAt,
        updatedAt: w.updatedAt,
        orderStatus: w.order.status,
      })),
      pagination: {
        total,
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        pages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch withdrawals' });
  }
});

// GET /api/merchant/withdrawals/:id  — refreshes status from Mural live
router.get('/withdrawals/:id', async (req, res) => {
  try {
    const withdrawalId = req.params['id'];

    await refreshWithdrawalStatus(withdrawalId);

    const withdrawal = await prisma.withdrawal.findUnique({
      where: { id: withdrawalId },
      include: { order: true },
    });

    if (!withdrawal) return res.status(404).json({ error: 'Withdrawal not found' });

    res.json({
      withdrawalId: withdrawal.id,
      orderId: withdrawal.orderId,
      muralPayoutId: withdrawal.muralPayoutId,
      status: withdrawal.status,
      usdcAmount: withdrawal.usdcAmount,
      copAmount: withdrawal.copAmount,
      exchangeRate: withdrawal.exchangeRate,
      createdAt: withdrawal.createdAt,
      updatedAt: withdrawal.updatedAt,
      order: {
        status: withdrawal.order.status,
        chargedAmount: withdrawal.order.chargedAmount,
        customerName: withdrawal.order.customerName,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch withdrawal' });
  }
});

export default router;
