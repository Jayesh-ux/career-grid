import { cn } from '@/lib/utils';

/** Up to two initials, set in the display serif. Stands in for a missing logo. */
export function CompanyMonogram({ name, logo, className }: { name?: string; logo?: string | null; className?: string }) {
  const initials = (name ?? '?')
    .replace(/\b(pvt|private|ltd|limited|inc|llp|llc)\b\.?/gi, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <span
      className={cn(
        'inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-foreground/15 bg-paper-deep font-display text-lg',
        className,
      )}
      aria-hidden="true"
    >
      {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : initials || '?'}
    </span>
  );
}
