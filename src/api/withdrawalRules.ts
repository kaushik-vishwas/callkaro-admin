import {apiRequest} from './client';

export type WithdrawalRules = {
  enabled: boolean;
  thresholdCoins: number;
  immediatePct: number;
  lockedPct: number;
  lockHours: number;
  minBalanceInr: number;
};

export type ReceiverWithdrawalRow = {
  receiverId: string;
  name: string;
  creditedCoins: number;
  thresholdCoins: number;
  eligible: boolean;
  eligibleAt: string | null;
  walletBalanceInr: number;
  lockedInr: number;
  availableInr: number;
  nextUnlockAt: string | null;
  withdrawnInr: number;
  lastWithdrawalAt: string | null;
};

export type ReceiverWithdrawalList = {
  total: number;
  page: number;
  limit: number;
  items: ReceiverWithdrawalRow[];
};

export type ReceiverWithdrawalDetail = {
  receiver: {id: string; name: string};
  state: {
    eligible: boolean;
    eligibleAt: string | null;
    eligibleAmountInr: number;
    creditedCoins: number;
    thresholdCoins: number;
    walletBalanceInr: number;
    lockedInr: number;
    availableInr: number;
    maxWithdrawableInr: number;
    nextUnlockAt: string | null;
    nextUnlockInSeconds: number;
  };
  holds: Array<{
    id: string;
    amountInr: number;
    amountCoins: number;
    status: 'locked' | 'released';
    unlockAt: string | null;
    releasedAt: string | null;
    createdAt: string | null;
  }>;
  withdrawals: Array<{
    id: string;
    amountInr: number;
    netInr: number;
    status: string;
    utr: string;
    createdAt: string | null;
    paidAt: string | null;
  }>;
};

export function fetchWithdrawalRules() {
  return apiRequest<{rules: WithdrawalRules}>('/admin/withdrawal-rules');
}

export function updateWithdrawalRules(payload: Partial<WithdrawalRules>) {
  return apiRequest<{rules: WithdrawalRules}>('/admin/withdrawal-rules', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function fetchReceiverWithdrawals(params: {
  search?: string;
  filter?: string;
  page?: number;
  limit?: number;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  return apiRequest<ReceiverWithdrawalList>(
    `/admin/withdrawal-rules/receivers${qs ? `?${qs}` : ''}`,
  );
}

export function fetchReceiverWithdrawalDetail(receiverId: string) {
  return apiRequest<ReceiverWithdrawalDetail>(
    `/admin/withdrawal-rules/receivers/${encodeURIComponent(receiverId)}`,
  );
}
