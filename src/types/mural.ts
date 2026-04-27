export interface MuralTokenAmount {
  tokenAmount: number;
  tokenSymbol: string;
}

export interface MuralFiatAmount {
  fiatAmount: number;
  fiatCurrencyCode: string;
}

// GET /accounts
export interface MuralWalletDetails {
  walletAddress: string;
  blockchain: string;
}

export interface MuralBalanceEntry {
  tokenAmount: number;
  tokenSymbol: string;
}

export interface MuralAccountDetails {
  balances: MuralBalanceEntry[];
  walletDetails: MuralWalletDetails;
}

export interface MuralAccount {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  isApiEnabled: boolean;
  status: string;
  accountDetails: MuralAccountDetails;
}

// POST /transactions/search/account/:accountId
export interface MuralTransactionAmount {
  tokenAmount: number;
  tokenSymbol: string;
}

export interface MuralTransactionDetails {
  type: string;  // 'deposit' | 'withdrawal' | etc.
  details?: {
    type: string;
    senderAddress?: string;
    blockchain?: string;
  };
}

export interface MuralTransaction {
  id: string;
  hash?: string;
  transactionExecutionDate: string;
  blockchain: string;
  amount: MuralTransactionAmount;
  accountId: string;
  transactionDetails: MuralTransactionDetails;
}

export interface MuralTransactionSearchResponse {
  results: MuralTransaction[];
  nextId?: string;
}

// POST /payouts/fees/token-to-fiat
export interface MuralFeeRequest {
  amount: MuralTokenAmount;
  fiatAndRailCode: string;
}

export interface MuralFeeResponse {
  type: 'success' | 'error';
  tokenSymbol: string;
  fiatAndRailCode: string;
  exchangeRate: number;
  exchangeFeePercentage: number;
  minTransactionValue: MuralTokenAmount;
  transactionFee: MuralTokenAmount;
  estimatedFiatAmount: MuralFiatAmount;
  tokenAmount: MuralTokenAmount;
}

// POST /payouts/payout
export interface MuralFiatRailDetails {
  type: string;  // discriminator — must match fiatAndRailCode (e.g. 'cop', 'usd', 'eur')
  bankAccountNumber: string;
  bankCode?: string;
  [key: string]: string | undefined;
}

export interface MuralPayoutDetails {
  type: 'fiat';
  fiatAndRailCode: string;
  bankName?: string;
  bankAccountOwner?: string;
  fiatAndRailDetails: MuralFiatRailDetails;
}

export interface MuralPhysicalAddress {
  address1: string;
  country: string;
  state: string;
  city: string;
  zip: string;
}

export interface MuralRecipientInfo {
  type: 'individual' | 'business' | 'counterpartyInfo';
  firstName?: string;
  lastName?: string;
  email?: string;
  dateOfBirth?: string;
  physicalAddress?: MuralPhysicalAddress;
  [key: string]: unknown;
}

export interface MuralPayoutEntry {
  amount: MuralTokenAmount;
  payoutDetails: MuralPayoutDetails;
  recipientInfo: MuralRecipientInfo;
}

export interface MuralCreatePayoutRequest {
  sourceAccountId: string;
  payouts: MuralPayoutEntry[];
}

export interface MuralPayoutStatus {
  id: string;
  status: string;
  payouts?: Array<{ id: string; status: string }>;
  [key: string]: unknown;
}

// Webhook event
export interface MuralWebhookTokenAmount {
  blockchain: string;
  tokenAmount: number;
  tokenSymbol: string;
  tokenContractAddress: string;
}

export interface MuralWebhookTransactionDetails {
  blockchain: string;
  transactionDate: string;
  transactionHash: string;
  sourceWalletAddress: string;
  destinationWalletAddress: string;
}

export interface MuralAccountCreditedPayload {
  type: 'account_credited';
  accountId: string;
  organizationId: string;
  transactionId: string;
  accountWalletAddress: string;
  tokenAmount: MuralWebhookTokenAmount;
  transactionDetails: MuralWebhookTransactionDetails;
}

export interface MuralWebhookEvent {
  type: string;
  payload: MuralAccountCreditedPayload;
}

// Order status constants
export const OrderStatus = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAYMENT_RECEIVED: 'PAYMENT_RECEIVED',
  WITHDRAWAL_INITIATED: 'WITHDRAWAL_INITIATED',
  WITHDRAWAL_COMPLETED: 'WITHDRAWAL_COMPLETED',
  FAILED: 'FAILED',
} as const;

export type OrderStatusType = (typeof OrderStatus)[keyof typeof OrderStatus];

// Withdrawal status constants
export const WithdrawalStatus = {
  AWAITING_EXECUTION: 'AWAITING_EXECUTION',
  PENDING: 'PENDING',
  EXECUTED: 'EXECUTED',
  PAYOUT_PENDING: 'PAYOUT_PENDING',
  PAYOUT_COMPLETED: 'PAYOUT_COMPLETED',
  FAILED: 'FAILED',
} as const;

export type WithdrawalStatusType = (typeof WithdrawalStatus)[keyof typeof WithdrawalStatus];
