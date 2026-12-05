import { jobApi } from '../apiClient';
import type { PaginatedResponse } from '@/lib/pagination';

/** In-app notifications (job-service /api/v1/notifications). */

export type NotificationType = 'JOB_ALERT' | 'APPLICATION_STATUS' | 'MESSAGE' | 'INTERVIEW' | 'SYSTEM';

export interface NotificationResponse {
  notificationId: number;
  title: string;
  content: string;
  type: NotificationType;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationStats {
  totalNotifications: number;
  unreadCount: number;
  readCount: number;
  typeBreakdown: Record<NotificationType, number>;
}

/** `type` and `unreadOnly` don't combine on the server; `type` wins. */
export const getNotifications = async (
  params: { page?: number; size?: number; unreadOnly?: boolean; type?: NotificationType } = {}
) =>
  (await jobApi.get<PaginatedResponse<NotificationResponse>>('/api/v1/notifications', {
    params: { page: params.page ?? 0, size: params.size ?? 20, unreadOnly: params.unreadOnly || undefined, type: params.type },
  })).data;

export const getUnreadNotificationCount = async (): Promise<number> =>
  (await jobApi.get<{ unreadCount: number }>('/api/v1/notifications/unread-count')).data.unreadCount;

export const getNotificationStats = async (): Promise<NotificationStats> =>
  (await jobApi.get<NotificationStats>('/api/v1/notifications/statistics')).data;

export const markNotificationRead = async (id: number): Promise<NotificationResponse> =>
  (await jobApi.patch<NotificationResponse>(`/api/v1/notifications/${id}/read`)).data;

export const markAllNotificationsRead = async (): Promise<void> => {
  await jobApi.patch('/api/v1/notifications/mark-all-read');
};

export const deleteNotification = async (id: number): Promise<void> => {
  await jobApi.delete(`/api/v1/notifications/${id}`);
};

export const deleteReadNotifications = async (): Promise<{ deletedCount: number }> =>
  (await jobApi.delete<{ deletedCount: number }>('/api/v1/notifications/read')).data;

/**
 * Where a notification should take the user. Notifications created before the links
 * were fixed point at routes that never existed in this app; map those across.
 */
export function notificationHref(n: Pick<NotificationResponse, 'actionUrl' | 'type'>): string | null {
  const url = n.actionUrl;
  if (!url) return n.type === 'MESSAGE' ? '/messages' : null;
  let m = url.match(/^\/jobs\/(\d+)\/applications$/);
  if (m) return `/employer/jobs/${m[1]}`;
  m = url.match(/^\/jobs\/(\d+)$/);
  if (m) return `/job/${m[1]}`;
  if (/^\/applications(\/\d+|\?.*)$/.test(url)) return '/applications';
  return url;
}
