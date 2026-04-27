import prisma from '../db/client';
import { config } from '../config';
import * as muralClient from './muralClient';
import { OrderStatus, WithdrawalStatus } from '../types/mural';

export async function initiateWithdrawal(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.status !== OrderStatus.PAYMENT_RECEIVED) return;

  // 1. Get COP quote
  const fee = await muralClient.getFeeTokenToFiat(
    order.chargedAmount,
    config.MERCHANT_FIAT_RAIL_CODE
  );

  // 2. Create payout request
  const payout = await muralClient.createPayout({
    sourceAccountId: config.MURAL_ACCOUNT_ID,
    payouts: [
      {
        amount: {
          tokenAmount: order.chargedAmount,
          tokenSymbol: 'USDC',
        },
        payoutDetails: {
          type: 'fiat',
          fiatAndRailCode: config.MERCHANT_FIAT_RAIL_CODE,
          bankName: config.MERCHANT_BANK_NAME,
          bankAccountOwner: config.MERCHANT_BANK_ACCOUNT_OWNER,
          fiatAndRailDetails: {
            type: config.MERCHANT_FIAT_RAIL_CODE,
            symbol: 'COP',
            accountType: config.MERCHANT_ACCOUNT_TYPE,
            phoneNumber: config.MERCHANT_PHONE_NUMBER,
            bankAccountNumber: config.MERCHANT_BANK_ACCOUNT_NUMBER,
            documentNumber: config.MERCHANT_DOCUMENT_NUMBER,
            documentType: config.MERCHANT_DOCUMENT_TYPE,
          },
        },
        recipientInfo: {
          type: 'individual',
          firstName: config.MERCHANT_FIRST_NAME,
          lastName: config.MERCHANT_LAST_NAME,
          email: config.MERCHANT_EMAIL,
          dateOfBirth: config.MERCHANT_DATE_OF_BIRTH,
          physicalAddress: {
            address1: config.MERCHANT_ADDRESS,
            country: config.MERCHANT_COUNTRY,
            state: config.MERCHANT_STATE,
            city: config.MERCHANT_CITY,
            zip: config.MERCHANT_ZIP,
          },
        },
      },
    ],
  });

  // 3. Execute payout immediately
  await muralClient.executePayout(payout.id);

  // 4. Persist withdrawal record and update order status
  await prisma.$transaction([
    prisma.withdrawal.create({
      data: {
        orderId,
        muralPayoutId: payout.id,
        usdcAmount: order.chargedAmount,
        copAmount: fee.estimatedFiatAmount.fiatAmount,
        exchangeRate: fee.exchangeRate,
        status: WithdrawalStatus.AWAITING_EXECUTION,
      },
    }),
    prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.WITHDRAWAL_INITIATED },
    }),
  ]);
}

// Maps Mural payout status strings to our internal WithdrawalStatus
function mapMuralStatus(muralStatus: string): string {
  const s = muralStatus.toUpperCase();
  if (s === 'PAYOUT_COMPLETED') return WithdrawalStatus.PAYOUT_COMPLETED;
  if (s === 'PAYOUT_PENDING') return WithdrawalStatus.PAYOUT_PENDING;
  if (s === 'EXECUTED' || s === 'PAYOUT_EXECUTED') return WithdrawalStatus.EXECUTED;
  if (s === 'PENDING') return WithdrawalStatus.PENDING;
  if (s === 'FAILED' || s === 'PAYOUT_FAILED') return WithdrawalStatus.FAILED;
  return s;
}

export async function refreshWithdrawalStatus(withdrawalId: string): Promise<void> {
  const withdrawal = await prisma.withdrawal.findUnique({ where: { id: withdrawalId } });
  if (!withdrawal) return;
  if (withdrawal.status === WithdrawalStatus.PAYOUT_COMPLETED ||
      withdrawal.status === WithdrawalStatus.FAILED) return;

  const payoutStatus = await muralClient.getPayoutStatus(withdrawal.muralPayoutId);

  // Check nested payout statuses if present
  let newStatus = mapMuralStatus(payoutStatus.status);
  if (Array.isArray(payoutStatus.payouts) && payoutStatus.payouts.length > 0) {
    const innerStatus = payoutStatus.payouts[0]?.status;
    if (innerStatus) newStatus = mapMuralStatus(innerStatus);
  }

  if (newStatus === withdrawal.status) return;

  await prisma.withdrawal.update({
    where: { id: withdrawalId },
    data: { status: newStatus },
  });

  if (newStatus === WithdrawalStatus.PAYOUT_COMPLETED) {
    await prisma.order.update({
      where: { id: withdrawal.orderId },
      data: { status: OrderStatus.WITHDRAWAL_COMPLETED },
    });
  }
}

export async function pollPendingWithdrawals(): Promise<void> {
  const pending = await prisma.withdrawal.findMany({
    where: {
      status: {
        notIn: [WithdrawalStatus.PAYOUT_COMPLETED, WithdrawalStatus.FAILED],
      },
    },
    select: { id: true },
  });

  for (const { id } of pending) {
    await refreshWithdrawalStatus(id).catch((err) => {
      console.error(`Error refreshing withdrawal ${id}:`, err);
    });
  }
}
