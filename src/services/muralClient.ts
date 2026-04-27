import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import type {
  MuralAccount,
  MuralTransactionSearchResponse,
  MuralFeeResponse,
  MuralCreatePayoutRequest,
  MuralPayoutStatus,
} from '../types/mural';

function buildClient(): AxiosInstance {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.MURAL_API_KEY}`,
    accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (config.MURAL_ORGANIZATION_ID) {
    headers['on-behalf-of'] = config.MURAL_ORGANIZATION_ID;
  }
  return axios.create({ baseURL: config.MURAL_BASE_URL, headers });
}

const client = buildClient();

export async function getAccounts(): Promise<MuralAccount[]> {
  const res = await client.get<MuralAccount[]>('/accounts');
  return res.data;
}

export async function searchTransactions(
  accountId: string,
  limit = 50,
  nextId?: string
): Promise<MuralTransactionSearchResponse> {
  const body: Record<string, unknown> = { limit };
  if (nextId) body['nextId'] = nextId;
  const res = await client.post<MuralTransactionSearchResponse>(
    `/transactions/search/account/${accountId}`,
    body
  );
  return res.data;
}

export async function getFeeTokenToFiat(
  tokenAmount: number,
  fiatAndRailCode: string
): Promise<MuralFeeResponse> {
  const res = await client.post<MuralFeeResponse[]>('/payouts/fees/token-to-fiat', {
    tokenFeeRequests: [
      {
        amount: { tokenAmount, tokenSymbol: 'USDC' },
        fiatAndRailCode,
      },
    ],
  });
  const first = res.data[0];
  if (!first) throw new Error('No fee response returned from Mural');
  return first;
}

export async function createPayout(body: MuralCreatePayoutRequest): Promise<MuralPayoutStatus> {
  const res = await client.post<MuralPayoutStatus>('/payouts/payout', body);
  return res.data;
}

export async function executePayout(payoutRequestId: string): Promise<void> {
  await client.post(
    `/payouts/payout/${payoutRequestId}/execute`,
    { exchangeRateToleranceMode: 'FLEXIBLE' },
    {
      headers: {
        'transfer-api-key': config.MURAL_TRANSFER_API_KEY,
      },
    }
  );
}

export async function getPayoutStatus(payoutRequestId: string): Promise<MuralPayoutStatus> {
  const res = await client.get<MuralPayoutStatus>(`/payouts/payout/${payoutRequestId}`);
  return res.data;
}
