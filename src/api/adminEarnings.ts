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
};

export async function fetchAdminEarnings(days: number) {
  return apiRequest<{summary: AdminEarningsSummary; days: number}>(
    `/admin/admin-earnings?days=${days}`,
  );
}
