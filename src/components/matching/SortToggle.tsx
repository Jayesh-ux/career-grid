import { ArrowDownWideNarrow } from 'lucide-react';
import type { MatchSort } from '@/lib/matching';

/** Best match / Newest segmented control for candidate lists. */
export function SortToggle({ value, onChange, busy }: { value: MatchSort; onChange: (next: MatchSort) => void; busy?: boolean }) {
  const option = (v: MatchSort, label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={value === v}
      onClick={() => onChange(v)}
      className={`whitespace-nowrap px-3 py-1.5 text-sm transition-colors ${value === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'}`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-3">
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <ArrowDownWideNarrow className="h-4 w-4" aria-hidden="true" /> Sort
      </span>
      <div role="radiogroup" aria-label="Sort candidates" aria-busy={busy || undefined} className="flex overflow-hidden rounded-md border border-foreground/70">
        {option('match', 'Best match')}
        {option('newest', 'Newest')}
      </div>
    </div>
  );
}
