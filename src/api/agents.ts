import {apiRequest} from './client';

export type AgentStatus = 'active' | 'inactive';

export type AdminAgentListItem = {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string;
  location: string;
  profileLimit: number | null;
  perMinuteCharge: number | null;
  joinedAt: string;
  lastActive: string;
  receivers: number;
  /** Connected calls across the agent's receivers. */
  calls?: number;
  /** Total completed call time across the agent's receivers, e.g. "4 min 5 sec". */
  talkTimeLabel?: string;
  /** Coins earned across the agent's receivers (calls + gifts + chat). */
  coinsEarned?: number;
  callCoinsEarned?: number;
  giftCoinsEarned?: number;
  chatCoinsEarned?: number;
  revenue: number;
  commission: number;
  pending: number;
  rank: number;
  status: AgentStatus;
  highRevenue: boolean;
  topCommission: boolean;
  avatarUrl?: string;
};

export type AdminAgentStats = {
  totalAgents: number;
  activeAgents: number;
  topPerforming: number;
  totalCommission: number;
  totalRevenue: number;
  totalCommissionLabel: string;
  revenueViaAgentsLabel: string;
};

export type AdminAgentProfile = AdminAgentListItem & {
  availableBalance: number;
  team: {
    totalReceivers: number;
    activeReceivers: number;
    onlineNow: number;
    blocked: number;
    inactive: number;
  };
  commissionDashboard: {
    totalEarned: number;
    pending: number;
    available: number;
    lifetimeEarnings: number;
    totalRevenueGenerated: number;
  };
  revenueAnalytics: {
    totalRevenue: number;
    avgRevPerReceiver: number;
    monthlyRevenue: number;
    growthPct: number;
    revenueRank: number;
  };
  earningsTrend: Array<{month: string; value: number}>;
  receiverPerformance: Array<{
    id: string;
    name: string;
    calls: number;
    coinsEarned: number;
    revenue: number;
    commission: number;
    status: 'active' | 'inactive' | 'blocked';
    statusKey?: string;
    stage?: string;
  }>;
  timeline: Array<{
    id: string;
    title: string;
    detail: string;
    tone: 'pink' | 'amber' | 'green' | 'purple';
  }>;
};

export type AgentsListResponse = {
  agents: AdminAgentListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export function formatInr(value: number) {
  return `₹ ${Number(value || 0).toLocaleString('en-IN')}`;
}

export function formatNumber(value: number) {
  return Number(value || 0).toLocaleString('en-IN');
}

export async function fetchAgentStats() {
  return apiRequest<{stats: AdminAgentStats}>('/admin/agents/stats');
}

export async function fetchAgents(params: {
  q?: string;
  tab?: string;
  status?: string;
  page?: number;
  limit?: number;
  dateFrom?: string;
  dateTo?: string;
} = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    search.set(key, String(value));
  });
  const qs = search.toString();
  return apiRequest<AgentsListResponse>(
    `/admin/agents${qs ? `?${qs}` : ''}`,
  );
}

export async function createAgent(payload: {
  name: string;
  location: string;
  phone: string;
  email: string;
  profileLimit: number;
  perMinuteCharge: number;
  /** Omit to auto-generate. */
  password?: string;
}) {
  return apiRequest<{
    agent: AdminAgentListItem;
    temporaryPassword: string;
  }>('/admin/agents', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchAgent(id: string) {
  return apiRequest<{agent: AdminAgentProfile}>(`/admin/agents/${id}`);
}

export async function updateAgent(
  id: string,
  payload: {
    name?: string;
    location?: string;
    email?: string;
    phone?: string;
    profileLimit?: number;
    perMinuteCharge?: number;
    /** Omit or leave out to keep the current password. */
    password?: string;
    isActive?: boolean;
    avatarUrl?: string;
  },
) {
  return apiRequest<{agent: AdminAgentProfile}>(`/admin/agents/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function resetAgentPassword(id: string, newPassword?: string) {
  return apiRequest<{temporaryPassword: string}>(
    `/admin/agents/${id}/reset-password`,
    {
      method: 'POST',
      body: JSON.stringify({newPassword}),
    },
  );
}

export type AgentCommissionLedgerEntry = {
  id: string;
  date: string;
  dateIso: string | null;
  receiverId: string;
  receiverName: string;
  source: string;
  sourceLabel: string;
  receiverEarnings: number;
  commission: number;
  coins: number;
  referenceId: string;
};

export async function fetchAgentCommissionLedger(
  id: string,
  params: {
    page?: number;
    limit?: number;
    dateFrom?: string;
    dateTo?: string;
  } = {},
) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    search.set(key, String(value));
  });
  const qs = search.toString();
  return apiRequest<{
    ledger: AgentCommissionLedgerEntry[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    summary: {
      totalCommission: number;
      totalCommissionLabel: string;
      entries: number;
    };
  }>(`/admin/agents/${encodeURIComponent(id)}/commission-ledger${qs ? `?${qs}` : ''}`);
}
