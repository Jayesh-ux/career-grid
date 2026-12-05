import { formatDistanceToNow } from 'date-fns';
import { Bell, Briefcase, CalendarClock, FileText, MessageSquare } from 'lucide-react';
import type { NotificationType } from '@/lib/services/notificationService';

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  APPLICATION_STATUS: 'Applications',
  INTERVIEW: 'Interviews',
  MESSAGE: 'Messages',
  JOB_ALERT: 'Job alerts',
  SYSTEM: 'System',
};

const ICONS: Record<NotificationType, typeof Bell> = {
  APPLICATION_STATUS: FileText,
  INTERVIEW: CalendarClock,
  MESSAGE: MessageSquare,
  JOB_ALERT: Briefcase,
  SYSTEM: Bell,
};

export function NotificationIcon({ type, className }: { type: NotificationType; className?: string }) {
  const Icon = ICONS[type] ?? Bell;
  return <Icon className={className} aria-hidden="true" />;
}

/** "5 minutes ago". The server sends local date-times without a zone. */
export function timeAgo(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : formatDistanceToNow(date, { addSuffix: true });
}

/** Shared React Query keys, so the header badges refresh when a page changes something. */
export const notificationKeys = {
  all: ['notifications'] as const,
  unread: ['notifications', 'unread'] as const,
};

export const messageKeys = {
  all: ['messages'] as const,
  unread: ['messages', 'unread'] as const,
  conversations: ['messages', 'conversations'] as const,
  thread: (otherUserId: number) => ['messages', 'thread', otherUserId] as const,
};
