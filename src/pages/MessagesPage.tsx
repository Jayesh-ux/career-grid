/**
 * Direct messages (/messages).
 *
 * URL state:
 * - `?with=<userId>` opens a conversation.
 * - `?application=<id>` opens (or starts) the conversation about that application. The
 *   server works out who the other person is and checks the caller is on it.
 *
 * Conversations can only be started about an application (from the applicant page or
 * the jobseeker's Applications page); after that either side can reply here.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, isSameDay } from 'date-fns';
import { toast } from 'sonner';
import { ArrowLeft, MessageSquare, Search, Send, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/lib/apiClient';
import {
  getContactForApplication,
  getConversation,
  getConversations,
  markConversationRead,
  deleteConversationForMe,
  searchMessages,
  sendMessage,
  type ConversationResponse,
  type MessageResponse,
} from '@/lib/services/messagingService';
import { messageKeys, notificationKeys, timeAgo } from '@/components/notifications/shared';

const MAX_LENGTH = 2000;

function initials(name?: string | null) {
  return (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
}

function Avatar({ name }: { name?: string | null }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-foreground/60 font-display text-sm">
      {initials(name)}
    </span>
  );
}

export function MessagesPage() {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const withId = Number(searchParams.get('with')) || null;
  const applicationParam = Number(searchParams.get('application')) || null;
  const [filter, setFilter] = useState('');

  const { data: conversations = [], isLoading: loadingConversations, isError: conversationsFailed, error: conversationsError } = useQuery({
    queryKey: messageKeys.conversations,
    queryFn: getConversations,
    refetchInterval: 20_000,
    staleTime: 0,
    enabled: isAuthenticated,
  });

  // Opening from an application: find out who's on the other side.
  const contactQuery = useQuery({
    queryKey: ['messages', 'contact', applicationParam],
    queryFn: () => getContactForApplication(applicationParam!),
    enabled: applicationParam != null,
    staleTime: 60_000,
  });
  const contact = contactQuery.data;
  useEffect(() => {
    if (contact && contact.otherUserId !== withId) {
      setSearchParams({ with: String(contact.otherUserId), application: String(contact.applicationId) }, { replace: true });
    }
  }, [contact, withId, setSearchParams]);

  const selected = conversations.find((c) => c.otherUserId === withId) ?? null;

  const keyword = filter.trim();
  const { data: searchResults } = useQuery({
    queryKey: ['messages', 'search', keyword],
    queryFn: () => searchMessages(keyword),
    enabled: keyword.length >= 2,
  });
  const matchingPartners = useMemo(() => {
    if (keyword.length < 2 || !user) return null;
    const ids = new Set<number>();
    for (const m of searchResults?.content ?? []) ids.add(m.senderId === user.userId ? m.receiverId : m.senderId);
    return ids;
  }, [searchResults, keyword, user]);
  const visibleConversations = conversations.filter((c) => {
    if (!keyword) return true;
    if (c.otherUserName.toLowerCase().includes(keyword.toLowerCase())) return true;
    if (c.jobTitle?.toLowerCase().includes(keyword.toLowerCase())) return true;
    return matchingPartners?.has(c.otherUserId) ?? false;
  });

  const openConversation = (c: ConversationResponse) => setSearchParams({ with: String(c.otherUserId) });
  const onChanged = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: messageKeys.all });
    queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  }, [queryClient]);

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <p className="eyebrow">Inbox</p>
        <h1 className="mt-1 text-4xl leading-[1.1] sm:text-[2.75rem]">Messages</h1>
      </div>

      <Card className="grid h-[calc(100vh-14rem)] min-h-[30rem] overflow-hidden md:grid-cols-[19rem_1fr]">
        {/* Conversation list: hidden on phones while a conversation is open. */}
        <aside className={`flex min-h-0 flex-col border-r ${withId ? 'hidden md:flex' : 'flex'}`}>
          <div className="border-b p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Search people or messages"
                aria-label="Search conversations"
                className="pl-8"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loadingConversations ? (
              <div className="space-y-2 p-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
            ) : conversationsFailed ? (
              <p className="p-4 text-sm text-muted-foreground">{getApiErrorMessage(conversationsError, 'Could not load conversations.')}</p>
            ) : visibleConversations.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                {keyword ? 'No conversations match.' : 'No conversations yet.'}
              </p>
            ) : (
              <ul>
                {visibleConversations.map((c) => {
                  const active = c.otherUserId === withId;
                  return (
                    <li key={c.otherUserId}>
                      <button
                        type="button"
                        onClick={() => openConversation(c)}
                        aria-current={active ? 'true' : undefined}
                        className={`flex w-full gap-3 border-b px-3 py-3 text-left transition-colors ${active ? 'bg-muted' : 'hover:bg-muted/60'}`}
                      >
                        <Avatar name={c.otherUserName} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className={`truncate text-sm ${c.unreadCount ? 'font-semibold' : 'font-medium'}`}>{c.otherUserName}</span>
                            <span className="shrink-0 text-[11px] text-muted-foreground">{timeAgo(c.lastMessageTime)}</span>
                          </span>
                          {c.jobTitle && <span className="block truncate text-xs text-muted-foreground">{c.jobTitle}</span>}
                          <span className="flex items-center justify-between gap-2">
                            <span className={`truncate text-sm ${c.unreadCount ? 'text-foreground' : 'text-muted-foreground'}`}>{c.lastMessage}</span>
                            {c.unreadCount > 0 && (
                              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                                {c.unreadCount}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        <section className={`min-h-0 flex-col ${withId ? 'flex' : 'hidden md:flex'}`}>
          {applicationParam && contactQuery.isError ? (
            <EmptyState title="Can't open this conversation" body={getApiErrorMessage(contactQuery.error, 'This application was not found.')} />
          ) : withId ? (
            <Thread
              key={withId}
              otherUserId={withId}
              myUserId={user?.userId ?? 0}
              name={selected?.otherUserName ?? contact?.otherUserName ?? null}
              jobTitle={selected?.jobTitle ?? contact?.jobTitle ?? null}
              applicationId={applicationParam ?? selected?.applicationId ?? null}
              exists={selected != null}
              onBack={() => setSearchParams({})}
              onChanged={onChanged}
            />
          ) : (
            <EmptyState
              title="Pick a conversation"
              body={
                user?.userType === 'EMPLOYER'
                  ? 'To message a candidate, open their application under My jobs and choose Message.'
                  : 'To message an employer, open Applications and choose Message on a job you applied to.'
              }
            />
          )}
        </section>
      </Card>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
      <MessageSquare className="h-10 w-10 text-muted-foreground/50" />
      <p className="font-display text-xl">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

interface ThreadProps {
  otherUserId: number;
  myUserId: number;
  name: string | null;
  jobTitle: string | null;
  /** Sent with new messages so they stay tied to the application. */
  applicationId: number | null;
  /** False for a conversation that hasn't started yet. */
  exists: boolean;
  onBack: () => void;
  onChanged: () => void;
}

function Thread({ otherUserId, myUserId, name, jobTitle, applicationId, exists, onBack, onChanged }: ThreadProps) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = useMutation({
    mutationFn: () => deleteConversationForMe(otherUserId),
    onSuccess: () => {
      setConfirmDelete(false);
      toast.success('Conversation deleted');
      onChanged();
      onBack();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Could not delete the conversation')),
  });
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: messageKeys.thread(otherUserId),
    queryFn: () => getConversation(otherUserId),
    refetchInterval: 10_000,
    staleTime: 0,
  });
  // The server returns newest first; show oldest at the top.
  const messages = useMemo(() => [...(data?.content ?? [])].reverse(), [data]);
  const otherName = name ?? messages.find((m) => m.senderId === otherUserId)?.senderName ?? messages.find((m) => m.receiverId === otherUserId)?.receiverName ?? 'Conversation';

  const hasUnread = messages.some((m) => m.receiverId === myUserId && !m.isRead);
  useEffect(() => {
    if (!hasUnread) return;
    markConversationRead(otherUserId).then(onChanged).catch(() => undefined);
  }, [hasUnread, otherUserId, onChanged]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const send = useMutation({
    mutationFn: (content: string) =>
      sendMessage(applicationId ? { content, applicationId } : { content, receiverId: otherUserId }),
    onSuccess: (message) => {
      setDraft('');
      queryClient.setQueryData(messageKeys.thread(otherUserId), (old: typeof data) =>
        old ? { ...old, content: [message, ...old.content] } : old
      );
      onChanged();
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Your message was not sent')),
  });

  const submit = () => {
    const content = draft.trim();
    if (!content || send.isPending) return;
    send.mutate(content);
  };

  const canSend = exists || applicationId != null || messages.length > 0;

  return (
    <>
      <header className="flex items-center gap-3 border-b px-3 py-3 sm:px-4">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onBack} aria-label="Back to conversations">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <Avatar name={otherName} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{otherName}</p>
          {jobTitle && <p className="truncate text-xs text-muted-foreground">About: {jobTitle}</p>}
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="icon" aria-label="Delete conversation" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </header>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              It's removed for you only; {otherName} keeps their copy. If either of you sends a new message, the conversation comes back with just the new messages.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); remove.mutate(); }} disabled={remove.isPending}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="min-h-0 flex-1 overflow-y-auto bg-background/40 px-3 py-4 sm:px-5" aria-live="polite">
        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-2/3" />)}</div>
        ) : isError ? (
          <p className="text-sm text-muted-foreground">{getApiErrorMessage(error, 'Could not load messages.')}</p>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {canSend ? `Start the conversation with ${otherName}.` : 'No messages yet.'}
          </p>
        ) : (
          <ol className="space-y-2">
            {messages.map((m, i) => (
              <MessageBubble key={m.messageId} message={m} mine={m.senderId === myUserId} previous={messages[i - 1]} />
            ))}
          </ol>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_LENGTH))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={canSend ? 'Write a message…' : 'You can reply once this conversation has started'}
            aria-label="Message"
            rows={2}
            disabled={!canSend}
            className="min-h-[2.75rem] resize-none"
          />
          <Button type="submit" variant="accent" disabled={!draft.trim() || send.isPending || !canSend} aria-label="Send">
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Enter to send, Shift+Enter for a new line{draft.length > MAX_LENGTH - 200 ? ` · ${MAX_LENGTH - draft.length} characters left` : ''}
        </p>
      </form>
    </>
  );
}

function MessageBubble({ message, mine, previous }: { message: MessageResponse; mine: boolean; previous?: MessageResponse }) {
  const sent = new Date(message.sentAt);
  const newDay = !previous || !isSameDay(new Date(previous.sentAt), sent);
  const newTopic = message.jobTitle && message.jobTitle !== previous?.jobTitle;
  return (
    <>
      {newDay && (
        <li className="py-2 text-center text-[11px] uppercase tracking-wider text-muted-foreground">{format(sent, 'EEE d MMM yyyy')}</li>
      )}
      {newTopic && !newDay && previous && (
        <li className="py-1 text-center text-[11px] text-muted-foreground">About {message.jobTitle}</li>
      )}
      <li className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
        <div
          className={`max-w-[80%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-sm ${
            mine ? 'bg-foreground text-background' : 'border bg-card'
          }`}
        >
          {message.content}
          <span className={`mt-1 block text-right text-[10px] ${mine ? 'text-background/70' : 'text-muted-foreground'}`}>
            {format(sent, 'HH:mm')}
            {mine && message.isRead ? ' · Read' : ''}
          </span>
        </div>
      </li>
    </>
  );
}
