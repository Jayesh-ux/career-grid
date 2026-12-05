/**
 * CareerGrid mark: a 3×3 grid with one cell lit in vermilion ("your place on
 * the grid"), next to a serif wordmark with "Grid" set in italic.
 */

import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('h-6 w-6', className)} aria-hidden="true" focusable="false">
      <rect x="1.5" y="1.5" width="21" height="21" rx="2" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8.5 1.5v21M15.5 1.5v21M1.5 8.5h21M1.5 15.5h21" stroke="currentColor" strokeWidth="1.25" />
      <rect x="15.5" y="8.5" width="7" height="7" className="fill-primary" />
    </svg>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-foreground', className)}>
      <LogoMark className={markClassName} />
      <span className="font-display text-[1.35rem] font-semibold leading-none tracking-tight">
        Career<span className="italic font-normal">Grid</span>
      </span>
    </span>
  );
}
