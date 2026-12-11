import {apiRequest} from './client';

export type WeeklyTargetStatus = 'active' | 'inactive';

export type WeeklyTarget = {
  id: string;
  name: string;
  targetCoins: number;
  rewardPercent: number;
  startDate: string;
  endDate: string;
  assignAll: boolean;
  receiverIds: string[];
  status: WeeklyTargetStatus;
  settledAt: string | null;
  receiverCount: number;
  createdAt?: string;
};

export type WeeklyTargetInput = {
  name: string;
  targetCoins: number;
  rewardPercent: number;
  startDate: string;
  endDate: string;
  assignAll: boolean;
  receiverIds: string[];
  status: WeeklyTargetStatus;
};

export type WeeklyTargetReportItem = {
  receiverId: string;
  receiverName: string;
  targetCoins: number;
  achievedCoins: number;
  completionPercent: number;
  totalGiftValueInr: number;
  receiverRewardInr: number;
  companyShareInr: number;
  eligible: boolean;
  rewardStatus: 'none' | 'pending' | 'processing' | 'credited';
  rewardCreditedAt: string | null;
};

export type WeeklyTargetReport = {
  target: WeeklyTarget;
  totals: {
    totalGiftValueInr: number;
    receiverRewardInr: number;
    companyShareInr: number;
    eligibleCount: number;
    creditedCount: number;
    pendingCount: number;
  };
  items: WeeklyTargetReportItem[];
};

export function fetchWeeklyTargets() {
  return apiRequest<{targets: WeeklyTarget[]}>('/admin/weekly-targets');
}

export function createWeeklyTarget(payload: WeeklyTargetInput) {
  return apiRequest<{target: WeeklyTarget}>('/admin/weekly-targets', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateWeeklyTarget(id: string, payload: Partial<WeeklyTargetInput>) {
  return apiRequest<{target: WeeklyTarget}>(
    `/admin/weekly-targets/${encodeURIComponent(id)}`,
    {method: 'PATCH', body: JSON.stringify(payload)},
  );
}

export function fetchWeeklyTargetReport(id: string) {
  return apiRequest<WeeklyTargetReport>(
    `/admin/weekly-targets/${encodeURIComponent(id)}/report`,
  );
}

export function runWeeklyTargetSettlement() {
  return apiRequest<{targetsSettled: number; rewardsCredited: number}>(
    '/admin/weekly-targets/settle',
    {method: 'POST'},
  );
}
