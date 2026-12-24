import {apiRequest} from './client';

export type KpiItem = {
  id: string;
  label: string;
  value: string;
  /** Small secondary line under the value, e.g. "+12 in last 7 days". */
  hint?: string;
  trend?: 'up' | 'down';
  /** 'danger' renders the value in red. */
  tone?: 'danger';
  /** Makes the whole card a link to this app route. */
  href?: string;
  /** Per-category counts shown in a popup on hover (failure cards). */
  breakdown?: {id: string; label: string; value: number}[];
};

export type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  time: string;
  tone: 'pink' | 'amber' | 'green' | 'blue';
};

export type HourBucket = {
  hour: number;
  call: number;
  online: number;
  idle: number;
};

export type RevenuePoint = {
  day: string;
  date?: string;
  value: number;
};

/** Days. 3650 is "Overall" (about ten years, i.e. all data). */
export type DashboardRange = 1 | 7 | 30 | 90 | 3650;

export type DashboardSection = 'kpis' | 'revenue' | 'idle' | 'activity';

export type DashboardData = {
  kpiDays: number;
  revenueDays: number;
  idleDays: number;
  generatedAt: string;
  kpisTop: KpiItem[];
  kpisBottom: KpiItem[];
  revenueSeries: RevenuePoint[];
  activityFeed: ActivityItem[];
  receiverActivity: HourBucket[];
  callerActivity: HourBucket[];
  receiverMaxY: number;
  callerMaxY: number;
  raw?: Record<string, number>;
};

export type DashboardQuery = {
  kpiDays: DashboardRange;
  revenueDays: DashboardRange;
  idleDays: DashboardRange;
  sections?: DashboardSection[];
};

export type IdleReceiver = {
  rank: number;
  id: string;
  name: string;
  age: number | null;
  level: number | null;
  avatarUrl: string;
  isOnline: boolean;
  status: string | null;
  onlineMinutes: number;
  callMinutes: number;
  idleMinutes: number;
  utilizationPct: number;
};

export type IdleReceiversPage = {
  rangeDays: number;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  receivers: IdleReceiver[];
};

/** One row of the idle activity table, for either receivers or callers. */
export type IdleActivityRow = {
  rank: number;
  id: string;
  name: string;
  /** Receivers only. */
  age: number | null;
  /** Receivers only. */
  level: number | null;
  avatarUrl: string;
  isOnline: boolean;
  onlineMinutes: number;
  callMinutes: number;
  idleMinutes: number;
  utilizationPct: number;
};

export type IdleActivityPage = {
  rangeDays: number;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  rows: IdleActivityRow[];
};

export type IdleCaller = Omit<IdleActivityRow, 'age' | 'level'>;

export type IdleCallersPage = Omit<IdleReceiversPage, 'receivers'> & {
  callers: IdleCaller[];
};

export async function fetchIdleReceivers(days: DashboardRange, page = 1) {
  const qs = new URLSearchParams({
    days: String(days),
    page: String(page),
    limit: '10',
  });
  return apiRequest<IdleReceiversPage>(
    `/admin/dashboard/idle-receivers?${qs.toString()}`,
  );
}

export async function fetchIdleCallers(days: DashboardRange, page = 1) {
  const qs = new URLSearchParams({
    days: String(days),
    page: String(page),
    limit: '10',
  });
  return apiRequest<IdleCallersPage>(
    `/admin/dashboard/idle-callers?${qs.toString()}`,
  );
}

/** Fetches one page of idle activity for receivers or callers, normalized to rows. */
export async function fetchIdleActivity(
  kind: 'receiver' | 'caller',
  days: DashboardRange,
  page = 1,
): Promise<IdleActivityPage> {
  if (kind === 'caller') {
    const res = await fetchIdleCallers(days, page);
    return {
      rangeDays: res.rangeDays,
      page: res.page,
      pageSize: res.pageSize,
      total: res.total,
      totalPages: res.totalPages,
      rows: res.callers.map(c => ({...c, age: null, level: null})),
    };
  }
  const res = await fetchIdleReceivers(days, page);
  return {
    rangeDays: res.rangeDays,
    page: res.page,
    pageSize: res.pageSize,
    total: res.total,
    totalPages: res.totalPages,
    rows: res.receivers,
  };
}

export async function fetchDashboard({
  kpiDays,
  revenueDays,
  idleDays,
  sections,
}: DashboardQuery) {
  const qs = new URLSearchParams({
    kpiDays: String(kpiDays),
    revenueDays: String(revenueDays),
    idleDays: String(idleDays),
  });
  if (sections?.length) qs.set('sections', sections.join(','));
  return apiRequest<{dashboard: Partial<DashboardData>}>(
    `/admin/dashboard?${qs.toString()}`,
  );
}

export type FinancialPeriod = 'daily' | 'last7' | 'last30' | 'last90' | 'all';

/** Cash view of the period: what callers paid, what is used, and where used cash went. */
export type CashTrail = {
  cashReceived: number;
  coinsSold: number;
  avgRatePerCoin: number;
  unusedCoins: number;
  freeRewardCoins: number;
  unusedCash: number;
  usedCash: number;
  talk: {
    coins: number;
    cash: number;
    calls: {coins: number; cash: number};
    chat: {coins: number; cash: number};
    admin: {cash: number; sharePct: number};
    agent: {cash: number; sharePct: number};
    receiver: {cash: number; sharePct: number};
  };
  bySource: {
    calls: {cash: number; admin: number; agent: number; receiver: number};
    chat: {cash: number; admin: number; agent: number; receiver: number};
    gifts: {cash: number; admin: number; agent: number; receiver: number};
  };
  gifts: {
    coins: number;
    cash: number;
    admin: {cash: number; sharePct: number};
    agent: {cash: number; sharePct: number};
    receiver: {cash: number; sharePct: number};
  };
  freeMinutes: {valueAtCoinRate: number; receiver: number; agent: number; admin: number};
  receiverTotal: {atCoinRate: number; withFreeMinutes: number};
  receiverEarned: {calls: number; chat: number; gifts: number; freeMinutes: number; total: number};
  agentEarned: {calls: number; chat: number; gifts: number; freeMinutes: number; total: number};
  adminEarned: {calls: number; chat: number; gifts: number; total: number; talkLoss: number};
  adminCash: {
    talkLoss: number;
    callsCommission: number;
    chatCommission: number;
    giftsCommission: number;
    total: number;
  };
  failedCalls: {
    count: number;
    coins: number;
    cash: number;
    zeroSecondCount: number;
    zeroSecondCoins: number;
  };
  reconciliation: {
    coinsSoldAllTime: number;
    coinsUsedAllTime: number;
    unusedWalletCoins: number;
    otherCoins: number;
  };
  coinRateReferenceInr: number;
  coinsPerRupee: number;
};

export type FinancialSummary = {
  period: FinancialPeriod;
  from: string;
  cashTrail: CashTrail;
  recharge: {
    income: number;
    coinsConsumed: {talk: number; gifts: number; total: number};
    unusedWalletBalanceCoins: number;
    unusedWalletBalanceNote: string;
  };
  platform: {
    grossInr: number;
    talkLossInr: number;
    retainedInr: number;
    receiverPoolInr: number;
    adminCommissionInr: number;
    adminTotalInr: number;
    finalSplit: {total: number; admin: number; agent: number; receiver: number};
    pool: {
      admin: {pct: number; inr: number};
      agent: {pct: number; inr: number};
      receiver: {pct: number; inr: number};
    };
  };
  distribution: {
    configuredPercents: {admin: number; agent: number; receiver: number};
    admin: {inr: number; sharePct: number};
    agent: {inr: number; sharePct: number};
    receiver: {inr: number; sharePct: number};
    total: number;
  };
  payouts: {
    agent: {paid: number; pending: number; tracked: boolean; note: string};
    receiver: {earned: number; paid: number; paidCount: number; pending: number; pendingCount: number};
  };
  admin: {previousWithdrawals: number; eligibleWithdrawal: number; tracked: boolean; note: string};
};

export async function fetchFinancialSummary(period: FinancialPeriod) {
  return apiRequest<{summary: FinancialSummary}>(
    `/admin/dashboard/financial?period=${period}`,
  );
}
