/**
 * Searchable audit log. The super admin console uses the platform scope (everything);
 * company administrators use the company scope (events tagged with their company).
 * Filters live in the URL so a filtered view can be bookmarked or shared.
 */

import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import { ChevronDown, ChevronRight, Download, Loader2, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Pagination } from '@/components/Pagination';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { exportAudit, searchAudit, type AuditEvent, type AuditFilter, type AuditScope } from '@/lib/services/adminService';

const CATEGORIES: { value: string; label: string; platformOnly?: boolean }[] = [
  { value: 'COMPANY', label: 'Company' },
  { value: 'TEAM', label: 'Team & seats' },
  { value: 'SUBSCRIPTION', label: 'Billing' },
  { value: 'JOB', label: 'Jobs' },
  { value: 'HIRING', label: 'Hiring' },
  { value: 'REVIEW', label: 'Reviews' },
  { value: 'TALENT', label: 'Talent pool' },
  { value: 'DIRECTORY', label: 'Candidate directory' },
  { value: 'USER', label: 'Accounts', platformOnly: true },
  { value: 'SECURITY', label: 'Security', platformOnly: true },
];
const categoryLabel = (c: string) => CATEGORIES.find((x) => x.value === c)?.label ?? c;
const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Platform admin',
  EMPLOYER: 'Recruiter',
  JOBSEEKER: 'Jobseeker',
  SYSTEM: 'System',
};
const PAGE_SIZE = 25;

function parseDetails(raw?: string | null): [string, string][] {
  if (!raw) return [];
  try {
    const obj = JSON.parse(raw);
    return Object.entries(obj).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)]);
  } catch {
    return [['details', raw]];
  }
}

const humanKey = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

export function AuditLogTable({ scope }: { scope: AuditScope }) {
  const platform = scope.kind === 'platform';
  const [params, setParams] = useSearchParams();

  const filter: AuditFilter = {
    q: params.get('q') ?? undefined,
    category: params.get('category') ?? undefined,
    actorUserId: params.get('actor') ? Number(params.get('actor')) : undefined,
    companyId: platform && params.get('company') ? Number(params.get('company')) : undefined,
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
  };
  const page = Number(params.get('page') ?? 0);
  // Labels for the actor/company chips, carried in the URL so a reload keeps them.
  const actorLabel = params.get('actorLabel');
  const companyLabel = params.get('companyLabel');

  const update = (changes: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v === undefined || v === '' ? next.delete(k) : next.set(k, String(v))));
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  // Debounced free-text search.
  const [search, setSearch] = useState(filter.q ?? '');
  useEffect(() => {
    const t = setTimeout(() => {
      if ((filter.q ?? '') !== search.trim()) update({ q: search.trim() || undefined });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const invalidRange = !!filter.from && !!filter.to && filter.from > filter.to;
  const scopeKey = platform ? 'platform' : scope.companyId;
  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['audit', scopeKey, filter, page],
    queryFn: () => searchAudit(scope, { ...filter, page, size: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    enabled: !invalidRange,
  });
  const events: AuditEvent[] = data?.content ?? [];
  const total = data?.totalElements ?? 0;

  const [open, setOpen] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const onExport = async () => {
    setExporting(true);
    try {
      const stamp = format(new Date(), 'yyyy-MM-dd');
      await exportAudit(scope, filter, platform ? `careergrid-audit-${stamp}.csv` : `company-audit-${stamp}.csv`);
    } catch (e) {
      showToast.error(getApiErrorMessage(e, 'Could not export the audit log'));
    } finally {
      setExporting(false);
    }
  };

  const hasFilters = !!(filter.q || filter.category || filter.actorUserId || filter.companyId || filter.from || filter.to);
  const categories = CATEGORIES.filter((c) => platform || !c.platformOnly);
  const cols = platform ? 5 : 4;

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-end gap-3">
        <div className="flex-1 min-w-0 space-y-1">
          <Label htmlFor="audit-search" className="text-xs text-muted-foreground">Search</Label>
          <Input
            id="audit-search"
            placeholder={platform ? 'What happened, who did it, or a record id' : 'What happened, a recruiter’s email, or a record id'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Category</Label>
          <Select value={filter.category ?? 'all'} onValueChange={(v) => update({ category: v === 'all' ? undefined : v })}>
            <SelectTrigger className="lg:w-44" aria-label="Category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-3">
          <div className="space-y-1">
            <Label htmlFor="audit-from" className="text-xs text-muted-foreground">From</Label>
            <Input id="audit-from" type="date" className="w-40" value={filter.from ?? ''} max={filter.to} onChange={(e) => update({ from: e.target.value || undefined })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="audit-to" className="text-xs text-muted-foreground">To</Label>
            <Input id="audit-to" type="date" className="w-40" value={filter.to ?? ''} min={filter.from} onChange={(e) => update({ to: e.target.value || undefined })} />
          </div>
        </div>
        <Button variant="outline" onClick={onExport} disabled={exporting || total === 0 || invalidRange} title="Downloads the newest 10,000 matching events">
          {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Export CSV
        </Button>
      </div>

      {(filter.actorUserId || filter.companyId || hasFilters) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {filter.actorUserId && (
            <Badge variant="secondary" className="gap-1 pr-1">
              Actor: {actorLabel ?? `user #${filter.actorUserId}`}
              <button type="button" aria-label="Clear actor filter" className="rounded p-0.5 hover:bg-muted" onClick={() => update({ actor: undefined, actorLabel: undefined })}>
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {filter.companyId && (
            <Badge variant="secondary" className="gap-1 pr-1">
              Company: {companyLabel ?? `#${filter.companyId}`}
              <button type="button" aria-label="Clear company filter" className="rounded p-0.5 hover:bg-muted" onClick={() => update({ company: undefined, companyLabel: undefined })}>
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {hasFilters && (
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => { setSearch(''); setParams(new URLSearchParams(), { replace: true }); }}>
              Clear all filters
            </Button>
          )}
        </div>
      )}

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {invalidRange
          ? 'The start date is after the end date.'
          : isLoading
            ? 'Loading…'
            : `${total.toLocaleString('en-IN')} event${total === 1 ? '' : 's'}${hasFilters ? ' match these filters' : ''}`}
        {isFetching && !isLoading && <Loader2 className="inline ml-2 h-3 w-3 animate-spin" />}
      </p>

      {isLoading ? (
        <Skeleton className="h-80" />
      ) : isError ? (
        <p className="text-sm text-muted-foreground">{getApiErrorMessage(error, 'Could not load the audit log.')}</p>
      ) : (
        <Card>
          {/* Phones: one stacked card per event */}
          <CardContent className="pt-4 md:hidden">
            {events.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {hasFilters ? 'No events match these filters.' : 'Nothing has been recorded yet. Actions appear here as they happen.'}
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {events.map((e) => {
                  const expanded = open === e.id;
                  return (
                    <li key={e.id} className="py-3 text-sm">
                      <button
                        type="button"
                        className="w-full text-left"
                        aria-expanded={expanded}
                        onClick={() => setOpen(expanded ? null : e.id)}
                      >
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(e.occurredAt), 'dd MMM, HH:mm')} · {formatDistanceToNow(new Date(e.occurredAt), { addSuffix: true })}
                        </p>
                        <p className="mt-0.5">{e.summary}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary" className="font-normal">{categoryLabel(e.category)}</Badge>
                          {platform && e.companyName && <span className="text-xs text-muted-foreground">{e.companyName}</span>}
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          By {e.actorEmail ?? 'System'}
                          {e.actorRole && e.actorUserId ? ` (${ROLE_LABEL[e.actorRole] ?? e.actorRole})` : ''}
                        </p>
                      </button>
                      {expanded && (
                        <div className="mt-2 rounded-md bg-muted/30 p-3">
                          <EventDetails e={e} platform={platform} />
                          {e.actorUserId && (
                            <Button
                              variant="link"
                              size="sm"
                              className="mt-2 h-auto p-0"
                              onClick={() => update({ actor: e.actorUserId!, actorLabel: e.actorEmail ?? undefined })}
                            >
                              Show only this person's actions
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>

          <CardContent className="pt-4 overflow-x-auto hidden md:block">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-muted-foreground border-b border-border">
                  <th className="py-2 w-8" aria-label="Expand" />
                  <th className="py-2 font-medium w-40">When</th>
                  <th className="py-2 font-medium">Event</th>
                  <th className="py-2 font-medium w-60">By</th>
                  {platform && <th className="py-2 font-medium w-44">Company</th>}
                </tr>
              </thead>
              <tbody>
                {events.length === 0 ? (
                  <tr>
                    <td colSpan={cols} className="py-12 text-center text-muted-foreground">
                      {hasFilters ? 'No events match these filters.' : 'Nothing has been recorded yet. Actions appear here as they happen.'}
                    </td>
                  </tr>
                ) : (
                  events.map((e) => {
                    const expanded = open === e.id;
                    return (
                      <Fragment key={e.id}>
                        <tr className={`border-b border-border/60 align-top ${expanded ? 'bg-muted/30' : ''}`}>
                          <td className="py-2.5">
                            <button
                              type="button"
                              className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                              aria-expanded={expanded}
                              aria-label={expanded ? 'Hide details' : 'Show details'}
                              onClick={() => setOpen(expanded ? null : e.id)}
                            >
                              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </button>
                          </td>
                          <td className="py-2.5 whitespace-nowrap">
                            <p title={format(new Date(e.occurredAt), 'dd MMM yyyy, HH:mm:ss')}>{format(new Date(e.occurredAt), 'dd MMM, HH:mm')}</p>
                            <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(e.occurredAt), { addSuffix: true })}</p>
                          </td>
                          <td className="py-2.5 pr-4">
                            <p>{e.summary}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <Badge variant="secondary" className="font-normal">{categoryLabel(e.category)}</Badge>
                              <code className="text-xs text-muted-foreground">{e.action}</code>
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 max-w-[15rem]">
                            {e.actorUserId ? (
                              <button
                                type="button"
                                className="block max-w-full truncate text-left hover:underline"
                                title={`${e.actorEmail ?? ''}: show only this person's actions`}
                                onClick={() => update({ actor: e.actorUserId!, actorLabel: e.actorEmail ?? undefined })}
                              >
                                {e.actorEmail ?? `User #${e.actorUserId}`}
                              </button>
                            ) : (
                              <span className="block truncate" title={e.actorEmail ?? undefined}>{e.actorEmail ?? 'System'}</span>
                            )}
                            {e.actorRole && e.actorUserId && <p className="text-xs text-muted-foreground">{ROLE_LABEL[e.actorRole] ?? e.actorRole}</p>}
                          </td>
                          {platform && (
                            <td className="py-2.5">
                              {e.companyId ? (
                                <button
                                  type="button"
                                  className="text-left hover:underline"
                                  title="Show only this company's events"
                                  onClick={() => update({ company: e.companyId!, companyLabel: e.companyName ?? undefined })}
                                >
                                  {e.companyName ?? `Company #${e.companyId}`}
                                </button>
                              ) : (
                                <span className="text-muted-foreground">Platform</span>
                              )}
                            </td>
                          )}
                        </tr>
                        {expanded && (
                          <tr className="border-b border-border/60 bg-muted/30">
                            <td />
                            <td colSpan={cols - 1} className="pb-4 pt-1">
                              <EventDetails e={e} platform={platform} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Pagination
        currentPage={page}
        totalPages={data?.totalPages ?? 1}
        onPageChange={(p) => update({ page: p || undefined })}
        isLoading={isFetching}
      />
    </div>
  );
}

function EventDetails({ e, platform }: { e: AuditEvent; platform: boolean }) {
  const details = parseDetails(e.details);
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-x-4 gap-y-1 text-xs">
      {e.targetType && (
        <>
          <dt className="text-muted-foreground">Record</dt>
          <dd>{e.targetType.toLowerCase()} #{e.targetId}</dd>
        </>
      )}
      {details.map(([k, v]) => (
        <Fragment key={k}>
          <dt className="text-muted-foreground">{humanKey(k)}</dt>
          <dd className="break-all">{v}</dd>
        </Fragment>
      ))}
      {e.ipAddress && (
        <>
          <dt className="text-muted-foreground">IP address</dt>
          <dd>{e.ipAddress}</dd>
        </>
      )}
      <dt className="text-muted-foreground">Exact time</dt>
      <dd>{format(new Date(e.occurredAt), 'dd MMM yyyy, HH:mm:ss')}</dd>
      <dt className="text-muted-foreground">Event id</dt>
      <dd>{e.id}{platform ? ` · ${e.service} service` : ''}</dd>
    </dl>
  );
}
