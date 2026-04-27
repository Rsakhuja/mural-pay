import prisma from '../db/client';
import { OrderStatus } from '../types/mural';
import type { MuralTransaction, MuralAccountCreditedPayload } from '../types/mural';
import { initiateWithdrawal } from './withdrawalService';

// Grace period: accept payment up to 5 minutes after order expiry
const EXPIRY_GRACE_MS = 5 * 60 * 1000;

async function matchAndProcess(muralTxId: string, txHash: string | undefined, amount: number, transactionDate: string): Promise<boolean> {
  // Avoid double-processing
  const existing = await prisma.payment.findFirst({ where: { muralTxId } });
  if (existing) return false;

  const graceCutoff = new Date(Date.now() - EXPIRY_GRACE_MS);

  const order = await prisma.order.findFirst({
    where: {
      status: OrderStatus.PENDING_PAYMENT,
      chargedAmount: amount,
      expiresAt: { gt: graceCutoff },
    },
    orderBy: { createdAt: 'asc' },
  });

  if (!order) return false;

  await prisma.$transaction([
    prisma.payment.create({
      data: {
        orderId: order.id,
        muralTxId,
        txHash: txHash ?? null,
        amountReceived: amount,
        receivedAt: new Date(transactionDate),
      },
    }),
    prisma.order.update({
      where: { id: order.id },
      data: { status: OrderStatus.PAYMENT_RECEIVED },
    }),
  ]);

  // Trigger auto-withdrawal asynchronously
  initiateWithdrawal(order.id).catch((err) => {
    const detail = err?.response?.data ?? err?.message ?? err;
    console.error(`Withdrawal failed for order ${order.id}:`, JSON.stringify(detail, null, 2));
  });

  return true;
}

export async function handleWebhookCredit(payload: MuralAccountCreditedPayload): Promise<boolean> {
  const { tokenAmount, transactionDetails, transactionId } = payload;

  if (tokenAmount.tokenSymbol.toUpperCase() !== 'USDC') return false;

  return matchAndProcess(
    transactionId,
    transactionDetails.transactionHash,
    tokenAmount.tokenAmount,
    transactionDetails.transactionDate
  );
}

export async function pollTransactions(transactions: MuralTransaction[]): Promise<number> {
  let matched = 0;

  for (const tx of transactions) {
    if (!tx.amount?.tokenSymbol) continue;
    if (tx.amount.tokenSymbol.toUpperCase() !== 'USDC') continue;
    if (tx.transactionDetails?.type !== 'deposit') continue;

    const didMatch = await matchAndProcess(
      tx.id,
      tx.hash,
      tx.amount.tokenAmount,
      tx.transactionExecutionDate ?? new Date().toISOString()
    );
    if (didMatch) matched++;
  }

  return matched;
}
