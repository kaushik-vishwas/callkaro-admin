import {apiRequest} from './client';

export type RechargeOfferStatus = 'active' | 'inactive';

export type RechargeOfferSettings = {
  enabled: boolean;
  waitMinutes: number;
  validityMinutes: number;
  firstOfferOncePerDay: boolean;
};

export type RechargeOffer = {
  id: string;
  position: number;
  amountInr: number;
  coins: number;
  status: RechargeOfferStatus;
};

export type RechargeOfferInput = {
  position?: number;
  amountInr: number;
  coins: number;
  status: RechargeOfferStatus;
};

export type RechargeOfferStats = {
  successfulRecharges: number;
  expiredOffers: number;
  activeOffers: number;
  waitingOffers: number;
  unlockedOffers: number;
  coinsGranted: number;
  revenueInr: number;
};

/** Caller's latest offer state: active, waiting, completed, expired. */
export type CallerOfferStatus = 'active' | 'waiting' | 'completed' | 'expired';

export type CallerOfferRow = {
  callerId: string;
  name: string;
  phone: string;
  email: string;
  latestStatus: CallerOfferStatus;
  latestPosition: number;
  latestAmountInr: number;
  latestCoins: number;
  unlockAt: string | null;
  expiresAt: string | null;
  attempts: number;
  unlocked: number;
  completed: number;
  expired: number;
  revenueInr: number;
  coinsGranted: number;
  lastActivityAt: string | null;
};

export type CallerOfferList = {
  total: number;
  page: number;
  limit: number;
  items: CallerOfferRow[];
};

export type OfferAttemptRow = {
  attemptId: string;
  cycleId: string;
  dayKey: string;
  position: number;
  amountInr: number;
  coins: number;
  status: CallerOfferStatus;
  unlockAt: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  completedAt: string | null;
  expiredAt: string | null;
  orderId: string | null;
  paymentId: string | null;
  coinsGranted: number;
};

export type CallerOfferHistory = {
  caller: {id: string; name: string; phone: string; email: string} | null;
  attempts: OfferAttemptRow[];
};

export function fetchRechargeOffers() {
  return apiRequest<{
    settings: RechargeOfferSettings;
    offers: RechargeOffer[];
  }>('/admin/recharge-offers');
}

export function updateRechargeOfferSettings(
  payload: Partial<RechargeOfferSettings>,
) {
  return apiRequest<{settings: RechargeOfferSettings}>(
    '/admin/recharge-offers/settings',
    {method: 'PATCH', body: JSON.stringify(payload)},
  );
}

export function createRechargeOffer(payload: RechargeOfferInput) {
  return apiRequest<{offer: RechargeOffer}>('/admin/recharge-offers/offers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateRechargeOffer(
  id: string,
  payload: Partial<RechargeOfferInput>,
) {
  return apiRequest<{offer: RechargeOffer}>(
    `/admin/recharge-offers/offers/${encodeURIComponent(id)}`,
    {method: 'PATCH', body: JSON.stringify(payload)},
  );
}

export function deleteRechargeOffer(id: string) {
  return apiRequest<{id: string}>(
    `/admin/recharge-offers/offers/${encodeURIComponent(id)}`,
    {method: 'DELETE'},
  );
}

export function fetchRechargeOfferStats() {
  return apiRequest<{stats: RechargeOfferStats}>(
    '/admin/recharge-offers/stats',
  );
}

export function fetchRechargeOfferCallers(params: {
  status?: CallerOfferStatus | '';
  page?: number;
  limit?: number;
}) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  const qs = query.toString();
  return apiRequest<CallerOfferList>(
    `/admin/recharge-offers/callers${qs ? `?${qs}` : ''}`,
  );
}

export function fetchRechargeOfferCallerHistory(callerId: string) {
  return apiRequest<CallerOfferHistory>(
    `/admin/recharge-offers/callers/${encodeURIComponent(callerId)}`,
  );
}
