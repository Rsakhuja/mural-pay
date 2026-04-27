import prisma from '../db/client';
import { config } from '../config';
import { getAccounts } from './muralClient';
import { OrderStatus } from '../types/mural';

interface CartItem {
  productId: string;
  quantity: number;
}

interface CreateOrderInput {
  customerName?: string;
  items: CartItem[];
}

let cachedWalletAddress: string | null = null;

async function getMerchantWalletAddress(): Promise<string> {
  if (cachedWalletAddress) return cachedWalletAddress;
  const accounts = await getAccounts();
  const account = accounts.find((a) => a.id === config.MURAL_ACCOUNT_ID) ?? accounts[0];
  if (!account) throw new Error('No Mural account found');
  cachedWalletAddress = account.accountDetails.walletDetails.walletAddress;
  return cachedWalletAddress;
}

async function assignUniqueAmount(baseTotal: number): Promise<number> {
  // Find all pending orders whose chargedAmount falls in [baseTotal, baseTotal + 1.00)
  const conflicting = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDING_PAYMENT,
      chargedAmount: { gte: baseTotal, lt: baseTotal + 1.0 },
    },
    select: { chargedAmount: true },
  });

  const taken = new Set(conflicting.map((o) => Math.round((o.chargedAmount - baseTotal) * 100)));

  for (let offset = 0; offset <= 99; offset++) {
    if (!taken.has(offset)) {
      return parseFloat((baseTotal + offset / 100).toFixed(2));
    }
  }

  throw new Error(
    'Too many concurrent orders with the same base total. Please try again shortly.'
  );
}

export async function createOrder(input: CreateOrderInput) {
  const productIds = input.items.map((i) => i.productId);
  const products = await prisma.product.findMany({ where: { id: { in: productIds } } });

  if (products.length !== productIds.length) {
    throw new Error('One or more product IDs are invalid');
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  let baseTotal = 0;

  for (const item of input.items) {
    const product = productMap.get(item.productId)!;
    baseTotal += product.priceUsdc * item.quantity;
  }
  baseTotal = parseFloat(baseTotal.toFixed(2));

  const chargedAmount = await assignUniqueAmount(baseTotal);
  const walletAddress = await getMerchantWalletAddress();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  const order = await prisma.order.create({
    data: {
      customerName: input.customerName,
      baseTotal,
      chargedAmount,
      walletAddress,
      expiresAt,
      items: {
        create: input.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: productMap.get(item.productId)!.priceUsdc,
        })),
      },
    },
    include: { items: { include: { product: true } } },
  });

  return order;
}

export async function expireStaleOrders() {
  const now = new Date();
  await prisma.order.updateMany({
    where: {
      status: OrderStatus.PENDING_PAYMENT,
      expiresAt: { lt: now },
    },
    data: { status: OrderStatus.FAILED },
  });
}
