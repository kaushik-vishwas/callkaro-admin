import {apiRequest} from './client';

/** Analytics filter: Today, Last 7 Days, Last 30 Days, Last 90 Days, Overall. */
export type VipPeriod = 'daily' | 'weekly' | 'last30' | 'last90' | 'overall' | 'monthly' | 'yearly';
export type VipPlanStatus = 'active' | 'inactive';
export type VipUserStatus = 'active' | 'blocked' | 'suspended';

/** Subscriber benefits a plan can grant. Checked = granted to that plan's callers. */
export type VipBenefitKey =
  | 'videoDiscount'
  | 'rechargeBonus'
  | 'freeChat'
  | 'crownProfile'
  | 'prioritySupport';

export type VipBenefits = Record<VipBenefitKey, boolean>;

export const VIP_BENEFIT_LABELS: Record<VipBenefitKey, string> = {
  videoDiscount: 'Video call coin discount',
  rechargeBonus: 'Recharge bonus on every recharge',
  freeChat: 'Free chat',
  crownProfile: 'Crown profile',
  prioritySupport: 'Priority support response',
};

export type VipPlan = {
  id: string;
  benefits?: VipBenefits;
  name: string;
  durationDays: number;
  durationLabel: string;
  price: number;
  originalPrice?: number;
  bonusCoins?: number;
  perDayLabel?: string;
  saveBadge?: string | null;
  /** % off the per-minute coin rate while this plan is active. */
  coinDiscountPercent?: number;
  /** % of recharged coins added as a bonus on every recharge while subscribed. */
  rechargeBonusPercent?: number;
  status: VipPlanStatus;
  popular?: boolean;
  icon: 'bolt' | 'calendar';
};

export type VipPlanStats = {
  activeVips: number;
  monthlyRevenue: number;
  monthlyRevenueLabel: string;
  conversionRate: string;
  totalCallers?: number;
};

export type VipTopUser = {
  id: string;
  name: string;
  userId: string;
  amountSpent: number;
  totalCalls: number;
  status: VipUserStatus | string;
};

export type VipSubscriberStats = {
  /** Callers currently on each plan and still in their VIP window. */
  weeklyActive: number;
  monthlyActive: number;
  /** Paid weekly / monthly subscriptions in the selected range. */
  weeklyNew: number;
  monthlyNew: number;
};

export type VipAnalytics = {
  revenue: number;
  revenueLabel: string;
  activeVipUsers: number;
  subscribers: VipSubscriberStats;
  chart: Array<{label: string; value: number}>;
  topUsers: VipTopUser[];
};

export type VipDirectoryStats = {
  totalCallers: number;
  activeCallers: number;
  vipCallers: number;
  totalRevenue?: number;
  totalRevenueLabel: string;
  avgRevenueLabel: string;
};

export type VipUser = {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string;
  gender: string;
  age: number;
  location: string;
  regDate: string;
  coins: number;
  totalRecharge: number;
  calls: number;
  vipPlan: string;
  vipPlanId?: string | null;
  vipExpiresAt?: string | null;
  status: VipUserStatus;
  lastActive: string;
  joinDate: string;
  balance: number;
  lastRecharge: string;
  lastWithdrawal: string;
  callSummary: {
    totalCalls: number;
    totalMins: number;
    coinsSpent: number;
    level: string;
  };
  activityStats: {
    totalCalls: number;
    vipCalls: number;
    coinsSpent: number;
    avgDuration: string;
  };
  recentCalls: Array<{
    id: string;
    name: string;
    callType: 'Video' | 'Audio' | string;
    duration: string;
    coins: number;
    dateTime: string;
  }>;
  transactions: Array<{
    id: string;
    date: string;
    type: string;
    amount: number;
    status: 'success' | 'failed' | 'pending' | string;
  }>;
};

export function formatInr(value: number) {
  return `₹ ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumber(value: number) {
  return Number(value || 0).toLocaleString('en-IN');
}

export async function fetchVipPlans() {
  return apiRequest<{plans: VipPlan[]; stats: VipPlanStats}>('/admin/vip/plans');
}

export async function fetchVipAnalytics(period: VipPeriod = 'monthly', rangeDays = 30) {
  return apiRequest<{analytics: VipAnalytics}>(
    `/admin/vip/analytics?period=${encodeURIComponent(period)}&rangeDays=${rangeDays}`,
  );
}

export async function fetchVipUsers(params: {
  q?: string;
  tab?: string;
  page?: number;
  limit?: number;
} = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    search.set(key, String(value));
  });
  const qs = search.toString();
  return apiRequest<{
    users: VipUser[];
    stats: VipDirectoryStats;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(`/admin/vip/users${qs ? `?${qs}` : ''}`);
}

export async function fetchVipUser(id: string) {
  return apiRequest<{user: VipUser}>(`/admin/vip/users/${encodeURIComponent(id)}`);
}

export type VipPlanUpdate = {
  title?: string;
  priceInr?: number;
  originalInr?: number;
  days?: number;
  bonusCoins?: number;
  perDayLabel?: string;
  saveBadge?: string;
  coinDiscountPercent?: number;
  rechargeBonusPercent?: number;
  benefits?: Partial<VipBenefits>;
  status?: 'active' | 'inactive';
};

export function updateVipPlan(id: string, payload: VipPlanUpdate) {
  return apiRequest<{plan: unknown}>(`/admin/vip/plans/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
