import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  notificationHref,
  type NotificationResponse,
} from '@/lib/services/notificationService';
import { getUnreadMessageCount } from '@/lib/services/messagingService';
import { messageKeys, NotificationIcon, notificationKeys, timeAgo } from './shared';

const POLL_MS = 30_000;

function CountBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
      {count > 99 ? '99+' : count}
    </span>
  );
}

/** Header link to /messages with the unread count. */
export function MessagesLink() {
  const { data: unread = 0 } = useQuery({
    queryKey: messageKeys.unread,
    queryFn: getUnreadMessageCount,
    refetchInterval: POLL_MS,
    staleTime: 0,
  });
  return (
    <Button variant="ghost" size="icon" asChild className="relative">
      <Link to="/messages" aria-label={unread ? `Messages, ${unread} unread` : 'Messages'}>
        <MessageSquare className="h-5 w-5" />
        <CountBadge count={unread} />
      </Link>
    </Button>
  );
}

/** Header bell: unread count, the latest few notifications, and a link to the inbox. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: unread = 0 } = useQuery({
    queryKey: notificationKeys.unread,
    queryFn: getUnreadNotificationCount,
    refetchInterval: POLL_MS,
    staleTime: 0,
  });
  const { data: latest, isLoading } = useQuery({
    queryKey: [...notificationKeys.all, 'latest'],
    queryFn: () => getNotifications({ size: 6 }),
    enabled: open,
    staleTime: 0,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  const markAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh });

  const openNotification = async (n: NotificationResponse) => {
    setOpen(false);
    if (!n.isRead) {
      markNotificationRead(n.notificationId).then(refresh).catch(() => undefined);
    }
    const href = notificationHref(n);
    if (href) navigate(href);
  };

  const items = latest?.content ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell className="h-5 w-5" />
          <CountBadge count={unread} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] max-w-[calc(100vw-2rem)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-display text-lg">Notifications</p>
          {unread > 0 && (
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              Mark all as read
            </Button>
          )}
        </div>
        <div className="max-h-[22rem] overflow-y-auto">
          {isLoading ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Loading…</p>
          ) : items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            <ul>
              {items.map((n) => (
                <li key={n.notificationId}>
                  <button
                    type="button"
                    onClick={() => openNotification(n)}
                    className="flex w-full gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-0 hover:bg-muted/60"
                  >
                    <NotificationIcon type={n.type} className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.isRead ? '' : 'font-semibold'}`}>{n.title}</span>
                      <span className="block truncate text-sm text-muted-foreground">{n.content}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{timeAgo(n.createdAt)}</span>
                    </span>
                    {!n.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="border-t px-4 py-2.5">
          <Link to="/notifications" onClick={() => setOpen(false)} className="text-sm font-medium link-draw">
            See all notifications
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
