/**
 * Notification inbox (/notifications): every notification for the signed-in user,
 * filterable by unread or type. Opening one marks it read and follows its link.
 */

import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Bell, Check, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Pagination } from '@/components/Pagination';
import { getApiErrorMessage } from '@/lib/apiClient';
import {
  deleteNotification,
  deleteReadNotifications,
  getNotifications,
  getNotificationStats,
  markAllNotificationsRead,
  markNotificationRead,
  notificationHref,
  type NotificationResponse,
  type NotificationType,
} from '@/lib/services/notificationService';
import { NOTIFICATION_TYPE_LABELS, NotificationIcon, notificationKeys, timeAgo } from '@/components/notifications/shared';

type Filter = 'ALL' | 'UNREAD' | NotificationType;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'UNREAD', label: 'Unread' },
  ...(Object.entries(NOTIFICATION_TYPE_LABELS) as [NotificationType, string][]).map(([value, label]) => ({ value, label })),
];

const PAGE_SIZE = 20;

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = (searchParams.get('filter') ?? 'ALL') as Filter;
  const [page, setPage] = useState(0);

  const { data: stats } = useQuery({ queryKey: [...notificationKeys.all, 'stats'], queryFn: getNotificationStats, staleTime: 0 });
  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: [...notificationKeys.all, 'list', filter, page],
    queryFn: () =>
      getNotifications({
        page,
        size: PAGE_SIZE,
        unreadOnly: filter === 'UNREAD',
        type: filter === 'ALL' || filter === 'UNREAD' ? undefined : filter,
      }),
    staleTime: 0,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => { refresh(); toast.success('All notifications marked as read'); },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Could not mark them as read')),
  });
  const clearRead = useMutation({
    mutationFn: deleteReadNotifications,
    onSuccess: (r) => { refresh(); toast.success(r.deletedCount ? `Removed ${r.deletedCount} read notification${r.deletedCount === 1 ? '' : 's'}` : 'Nothing to clear'); },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Could not clear read notifications')),
  });
  const markOne = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh });
  const removeOne = useMutation({
    mutationFn: deleteNotification,
    onSuccess: refresh,
    onError: (e) => toast.error(getApiErrorMessage(e, 'Could not delete the notification')),
  });

  const open = (n: NotificationResponse) => {
    if (!n.isRead) markOne.mutate(n.notificationId);
    const href = notificationHref(n);
    if (href) navigate(href);
  };

  const count = (value: Filter): number | undefined => {
    if (!stats) return undefined;
    if (value === 'ALL') return stats.totalNotifications;
    if (value === 'UNREAD') return stats.unreadCount;
    return stats.typeBreakdown?.[value] ?? 0;
  };

  const items = data?.content ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="container mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Inbox</p>
          <h1 className="mt-1 text-4xl leading-[1.1] sm:text-[2.75rem]">Notifications</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => markAll.mutate()} disabled={markAll.isPending || !stats?.unreadCount}>
            <Check className="h-4 w-4" /> Mark all as read
          </Button>
          <Button variant="ghost" size="sm" onClick={() => clearRead.mutate()} disabled={clearRead.isPending || !stats?.readCount}>
            <Trash2 className="h-4 w-4" /> Clear read
          </Button>
        </div>
      </div>

      <Tabs
        value={filter}
        onValueChange={(value) => {
          setPage(0);
          setSearchParams(value === 'ALL' ? {} : { filter: value }, { replace: true });
        }}
      >
        <TabsList className="h-auto flex-wrap">
          {FILTERS.map((f) => (
            <TabsTrigger key={f.value} value={f.value}>
              {f.label}
              {count(f.value) != null && <span className="ml-1.5 text-xs opacity-70">{count(f.value)}</span>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : isError ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">{getApiErrorMessage(error, 'Could not load notifications.')}</CardContent></Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="space-y-2 py-12 text-center">
            <Bell className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <p className="text-muted-foreground">{filter === 'UNREAD' ? "You're all caught up." : 'No notifications here yet.'}</p>
          </CardContent>
        </Card>
      ) : (
        <Card className={isFetching ? 'opacity-70' : ''}>
          <ul>
            {items.map((n) => (
              <li key={n.notificationId} className="group flex items-start gap-3 border-b px-4 py-4 last:border-0 sm:px-5">
                <NotificationIcon type={n.type} className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                  <span className="flex items-center gap-2">
                    {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                    <span className={n.isRead ? '' : 'font-semibold'}>{n.title}</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{n.content}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {NOTIFICATION_TYPE_LABELS[n.type] ?? n.type} · {timeAgo(n.createdAt)}
                  </span>
                </button>
                <div className="flex shrink-0 gap-1">
                  {!n.isRead && (
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Mark as read" onClick={() => markOne.mutate(n.notificationId)}>
                      <Check className="h-4 w-4" />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Delete" onClick={() => removeOne.mutate(n.notificationId)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} isLoading={isFetching} />
    </div>
  );
}
