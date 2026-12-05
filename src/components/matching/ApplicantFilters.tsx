import { useEffect, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EMPTY_FILTERS, activeFilterCount, type ApplicantFilters as Filters } from '@/lib/applicantFilters';

const ANY = 'any';

const MIN_MATCH = [
  { value: ANY, label: 'Any match' },
  { value: '50', label: '50% or more' },
  { value: '60', label: '60% or more' },
  { value: '75', label: '75% or more' },
  { value: '90', label: '90% or more' },
];

const NOTICE = [
  { value: ANY, label: 'Any notice period' },
  { value: 'IMMEDIATE', label: 'Immediate' },
  { value: 'DAYS_15', label: 'Within 15 days' },
  { value: 'MONTH_1', label: 'Within 30 days' },
  { value: 'MONTH_2', label: 'Within 60 days' },
  { value: 'MONTH_3', label: 'Within 90 days' },
];

/**
 * Filters for a job's applicants. Text and number fields apply on Enter or when the field
 * loses focus, so typing doesn't fire a request per keystroke.
 */
export function ApplicantFilters({
  value,
  onChange,
  shown,
  total,
}: {
  value: Filters;
  onChange: (next: Filters) => void;
  /** People who pass the filters, and everyone, for "Showing 3 of 8". */
  shown?: number;
  total?: number;
}) {
  const active = activeFilterCount(value);
  // A shared link can carry any minimum (say 40); show it as an option so the select isn't blank.
  const matchOptions = value.minMatch && !MIN_MATCH.some((o) => o.value === value.minMatch)
    ? [...MIN_MATCH, { value: value.minMatch, label: `${value.minMatch}% or more` }].sort((a, b) => (a.value === ANY ? -1 : b.value === ANY ? 1 : Number(a.value) - Number(b.value)))
    : MIN_MATCH;
  const [open, setOpen] = useState(active > 0);
  const [draft, setDraft] = useState({ minYears: value.minYears, maxYears: value.maxYears, location: value.location });
  // Sync each field only when its own value changes (e.g. "Clear filters"). Syncing all three
  // together wiped the maximum years while it was being typed, because leaving the minimum
  // field applies it and updates the URL.
  useEffect(() => setDraft((d) => ({ ...d, minYears: value.minYears })), [value.minYears]);
  useEffect(() => setDraft((d) => ({ ...d, maxYears: value.maxYears })), [value.maxYears]);
  useEffect(() => setDraft((d) => ({ ...d, location: value.location })), [value.location]);

  const commit = () => {
    if (draft.minYears !== value.minYears || draft.maxYears !== value.maxYears || draft.location !== value.location) {
      onChange({ ...value, ...draft });
    }
  };
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') commit();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant={active ? 'default' : 'outline'} size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="applicant-filters">
          <SlidersHorizontal className="h-4 w-4" />
          Filters{active ? ` (${active})` : ''}
        </Button>
        {active > 0 && (
          <>
            {shown != null && total != null && (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                Showing {shown} of {total} applicant{total === 1 ? '' : 's'}
                {total - shown > 0 ? ` · ${total - shown} hidden by filters` : ''}
              </p>
            )}
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => onChange(EMPTY_FILTERS)}>
              <X className="h-3.5 w-3.5" /> Clear filters
            </Button>
          </>
        )}
      </div>

      {open && (
        <div id="applicant-filters" className="grid gap-4 rounded-md border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="f-match">Match</Label>
            <Select value={value.minMatch || ANY} onValueChange={(v) => onChange({ ...value, minMatch: v === ANY ? '' : v })}>
              <SelectTrigger id="f-match"><SelectValue /></SelectTrigger>
              <SelectContent>{matchOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="f-notice">Notice period</Label>
            <Select value={value.maxNotice || ANY} onValueChange={(v) => onChange({ ...value, maxNotice: v === ANY ? '' : v })}>
              <SelectTrigger id="f-notice"><SelectValue /></SelectTrigger>
              <SelectContent>{NOTICE.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="f-location">Location</Label>
            <Input
              id="f-location"
              value={draft.location}
              onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
              onBlur={commit}
              onKeyDown={onEnter}
              placeholder="City, or Remote"
            />
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium leading-none">Experience (years)</legend>
            <div className="flex items-center gap-2 pt-1.5">
              <Input
                aria-label="Minimum years"
                type="number"
                inputMode="numeric"
                min={0}
                value={draft.minYears}
                onChange={(e) => setDraft((d) => ({ ...d, minYears: e.target.value }))}
                onBlur={commit}
                onKeyDown={onEnter}
                placeholder="Min"
              />
              <span className="text-muted-foreground">to</span>
              <Input
                aria-label="Maximum years"
                type="number"
                inputMode="numeric"
                min={0}
                value={draft.maxYears}
                onChange={(e) => setDraft((d) => ({ ...d, maxYears: e.target.value }))}
                onBlur={commit}
                onKeyDown={onEnter}
                placeholder="Max"
              />
            </div>
          </fieldset>

          <div className="flex flex-col justify-end gap-3 sm:col-span-2 lg:col-span-2">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={value.allRequired} onCheckedChange={(c) => onChange({ ...value, allRequired: c === true })} />
              Has every required skill
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={value.inBudget} onCheckedChange={(c) => onChange({ ...value, inBudget: c === true })} />
              Expected salary within this job's budget
            </label>
          </div>

          <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">
            People without the data a filter needs (say, no notice period on their profile) are hidden while that filter is on.
          </p>
        </div>
      )}
    </div>
  );
}
