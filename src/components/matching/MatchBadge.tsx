import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Minus, X } from 'lucide-react';
import { matchBand, type MatchResult } from '@/lib/matching';

const BAND_STYLE = {
  strong: 'border-success/40 bg-success/10 text-success',
  fair: 'border-foreground/30 bg-muted text-foreground',
  weak: 'border-border bg-background text-muted-foreground',
  unknown: 'border-dashed border-border bg-background text-muted-foreground',
} as const;

/**
 * "86% match" chip that expands to the breakdown below it. Pass `expanded`/`onToggle`
 * to control it from the parent, or let it manage itself.
 */
export function MatchBadge({ match, expanded, onToggle }: { match?: MatchResult | null; expanded?: boolean; onToggle?: () => void }) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = expanded ?? ownOpen;
  const toggle = onToggle ?? (() => setOwnOpen((v) => !v));
  if (!match) return null;

  const band = matchBand(match.score);
  const label = match.score == null ? 'Match unknown' : `${match.score}% match`;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        toggle();
      }}
      aria-expanded={open}
      title={match.limited ? 'Limited data: imported record' : 'How this was scored'}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums transition-colors hover:border-foreground/60 ${BAND_STYLE[band]}`}
    >
      {label}
      {match.limited && <span className="font-normal opacity-80">· limited</span>}
      {open ? <ChevronUp className="h-3 w-3" aria-hidden="true" /> : <ChevronDown className="h-3 w-3" aria-hidden="true" />}
    </button>
  );
}

/** Static score chip for list rows that link elsewhere (no breakdown). */
export function MatchScoreChip({ match }: { match?: MatchResult | null }) {
  if (!match || match.score == null) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${BAND_STYLE[matchBand(match.score)]}`}
      title={match.limited ? 'Limited data: imported record' : 'Match score; open the job to see why'}
    >
      {match.score}% match{match.limited ? ' · limited' : ''}
    </span>
  );
}

/** The parts of the score, with matched skills ticked and missing required ones flagged. */
export function MatchBreakdown({ match }: { match: MatchResult }) {
  return (
    <div className="space-y-3 rounded-md border bg-background/60 p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">How this match was scored</p>
        {match.summary && <p className="text-xs text-muted-foreground">{match.summary}</p>}
      </div>
      <ul className="space-y-2">
        {match.parts.map((part) => (
          <li key={part.key} className="grid grid-cols-1 items-start gap-0.5 text-sm sm:grid-cols-[9rem_6rem_1fr] sm:gap-3">
            <span className="font-medium">{part.label}</span>
            <span className="hidden sm:block">
              {part.known ? (
                <span className="flex items-center gap-2">
                  <span className="h-1.5 w-12 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <span className="block h-full bg-foreground" style={{ width: `${Math.round((part.points / part.max) * 100)}%` }} />
                  </span>
                  <span className="figure text-xs tabular-nums">{formatPoints(part.points)}/{part.max}</span>
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">not scored</span>
              )}
            </span>
            <span className="text-muted-foreground">
              <span className="sm:hidden figure mr-1 text-xs text-foreground">{part.known ? `${formatPoints(part.points)}/${part.max}` : 'not scored'} ·</span>
              {part.note}
            </span>
          </li>
        ))}
      </ul>
      {(match.matchedSkills.length > 0 || match.missingRequired.length > 0 || match.missingPreferred.length > 0) && (
        <div className="flex flex-wrap gap-1.5 border-t pt-3" aria-label="Skills">
          {match.matchedSkills.map((s) => (
            <span key={`m-${s}`} className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-xs text-success">
              <Check className="h-3 w-3" aria-hidden="true" /> {s}
            </span>
          ))}
          {match.missingRequired.map((s) => (
            <span key={`r-${s}`} className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-xs text-destructive">
              <X className="h-3 w-3" aria-hidden="true" /> {s} <span className="sr-only">(required, missing)</span><span aria-hidden="true">· required</span>
            </span>
          ))}
          {match.missingPreferred.map((s) => (
            <span key={`p-${s}`} className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
              <Minus className="h-3 w-3" aria-hidden="true" /> {s} <span className="sr-only">(preferred, missing)</span>
            </span>
          ))}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">
        The score helps you sort. It never hides anyone, and it doesn't use name, gender or age.
      </p>
    </div>
  );
}

function formatPoints(points: number) {
  return Number.isInteger(points) ? String(points) : points.toFixed(1);
}
