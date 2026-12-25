import {apiRequest} from './client';

/** Every scenario for the Admin Earnings page, in rupees. */
export type AdminEarningsSummary = {
  actualAdmin: number;
  commissionAll: number;
  freeAdmin: number;
  retained: number;
  withdrawalFees: number;
  freeReceiver: number;
  freeAgent: number;
  freeMinutesValue: number;
  paidGross: number;
  allGross: number;
  freeGross: number;
  rechargePaid: number;
  rechargedCoins: number;
  netAdmin: number;
  netAdminAfterDeductions: number;
  /** Current coin value (coins per ₹1), as configured by the admin. */
  coinsPerRupee: number;
  /** Same figures the dashboard uses (what callers actually paid), for the same period. */
  cashBasis: {
    moneyIn: number;
    talkLoss: number;
    callsCommission: number;
    chatCommission: number;
    giftsCommission: number;
    receiverTopUp: number;
    finalAdminCash: number;
    withdrawable: number;
  };
};

export async function fetchAdminEarnings(days: number) {
  return apiRequest<{summary: AdminEarningsSummary; days: number}>(
    `/admin/admin-earnings?days=${days}`,
  );
}
