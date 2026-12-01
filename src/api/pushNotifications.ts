import {apiRequest} from './client';

export type PushSelectionMode = 'random' | 'ranked';

export type PushTemplate = {id: string; title: string; body: string};

export type PushSettings = {
  enabled: boolean;
  dailyCount: number;
  windowStartHour: number;
  windowEndHour: number;
  selectionMode: PushSelectionMode;
  prioritizeOnline: boolean;
  requirePhoto: boolean;
  attributionWindowHours: number;
  templates: PushTemplate[];
};

export type PushTotals = {
  scheduled: number;
  sent: number;
  failed: number;
  skipped: number;
  delivered: number;
  clicked: number;
  profileVisited: number;
  chats: number;
  calls: number;
  interacted: number;
  interactedCallers: number;
  clickRate: number;
  profileVisitRate: number;
  interactionRate: number;
  activeDevices: number;
  callersOptedOut: number;
  eligibleCallers: number;
};

export type PushCounts = Omit<PushTotals, 'clickRate' | 'profileVisitRate' | 'interactionRate' | 'activeDevices' | 'callersOptedOut' | 'eligibleCallers'>;

export type PushReport = {
  range: {from: string; to: string};
  totals: PushTotals;
  days: Array<PushCounts & {dayKey: string}>;
  bySlot: Array<PushCounts & {slot: number}>;
};

export type PushDeliveryRow = {
  id: string;
  dayKey: string;
  slot: number;
  scheduledAt: string;
  sentAt: string | null;
  status: 'scheduled' | 'sending' | 'sent' | 'failed' | 'skipped';
  skipReason: string;
  receiptStatus: 'pending' | 'ok' | 'error';
  receiptError: string;
  title: string;
  body: string;
  callerId: string;
  callerName: string;
  callerPhone: string;
  receiverId: string;
  receiverName: string;
  clickedAt: string | null;
  profileVisitedAt: string | null;
  interactionType: 'chat' | 'call' | null;
  interactedAt: string | null;
};

export type PushDeliveryList = {total: number; page: number; limit: number; items: PushDeliveryRow[]};

export function fetchPushSettings() {
  return apiRequest<{settings: PushSettings}>('/admin/push/settings');
}

export function updatePushSettings(payload: Partial<PushSettings>) {
  return apiRequest<{settings: PushSettings}>('/admin/push/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

function rangeQuery(params: {from?: string; to?: string; status?: string; page?: number; limit?: number}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

export function fetchPushReport(params: {from?: string; to?: string}) {
  return apiRequest<{report: PushReport}>(`/admin/push/report${rangeQuery(params)}`);
}

export function fetchPushDeliveries(params: {from?: string; to?: string; status?: string; page?: number; limit?: number}) {
  return apiRequest<PushDeliveryList>(`/admin/push/deliveries${rangeQuery(params)}`);
}
