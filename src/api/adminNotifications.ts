import {apiRequest} from './client';

export type AdminNotification = {
  id: string;
  type: 'receiver_agent_approved';
  title: string;
  body: string;
  receiverId: string | null;
  agentId: string | null;
  read: boolean;
  createdAt: string;
};

export function fetchAdminNotifications() {
  return apiRequest<{notifications: AdminNotification[]; unreadCount: number}>(
    '/admin/notifications',
  );
}

export function fetchAdminUnreadCount() {
  return apiRequest<{unreadCount: number}>('/admin/notifications/unread-count');
}

export function markAdminNotificationRead(id: string) {
  return apiRequest<Record<string, never>>(`/admin/notifications/${id}/read`, {
    method: 'POST',
  });
}

export function markAllAdminNotificationsRead() {
  return apiRequest<Record<string, never>>('/admin/notifications/read-all', {
    method: 'POST',
  });
}
