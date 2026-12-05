/**
 * Company entry for the directory (/companies): monogram, name, facts and rating,
 * separated by rules rather than boxed in a heavy card.
 */

import React from 'react';
import { ArrowUpRight, BadgeCheck, Star } from 'lucide-react';
import type { CompanyResponse } from '@/api/types/openapi';
import { CompanyMonogram } from '@/components/company/CompanyMonogram';
import { humanizeEnum } from '@/lib/jobDisplay';

interface CompanyCardProps {
  company: CompanyResponse;
  onViewDetails?: (companyId: number) => void;
}

export const CompanyCard: React.FC<CompanyCardProps> = ({ company, onViewDetails }) => {
  // New companies start at 0.0, which reads as "badly rated"; hide until reviewed.
  const hasRatings = (company.reviewCount ?? 0) > 0 && !!company.rating;
  const facts = [company.industry, company.headquarters, company.employeeCount ? `${company.employeeCount} people` : company.size ? humanizeEnum(company.size) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <article
      className="group flex h-full cursor-pointer flex-col rounded-lg border border-border bg-card p-5 sm:p-6 transition-colors hover:border-foreground/60"
      onClick={() => onViewDetails?.(company.companyId!)}
    >
      <div className="flex items-start gap-4">
        <CompanyMonogram name={company.companyName} logo={company.logo} />
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 text-xl leading-snug">
            <span className="link-draw truncate">{company.companyName}</span>
            {company.isVerified && <BadgeCheck className="h-4 w-4 shrink-0 text-success" aria-label="Verified company" />}
          </h3>
          {facts && <p className="mt-1 text-sm text-muted-foreground">{facts}</p>}
        </div>
        <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-foreground transition-all group-hover:text-foreground group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
      </div>

      {company.description && (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground line-clamp-2">{company.description}</p>
      )}

      <div className="mt-auto pt-5">
        <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
          {hasRatings ? (
            <span className="flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-foreground text-foreground" aria-hidden="true" />
              <span className="figure">{company.rating!.toFixed(1)}</span>
              <span className="text-muted-foreground">
                from {company.reviewCount} review{company.reviewCount === 1 ? '' : 's'}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">No reviews yet</span>
          )}
          {onViewDetails && (
            <button
              type="button"
              className="font-medium link-draw"
              onClick={(e) => {
                e.stopPropagation();
                onViewDetails(company.companyId!);
              }}
            >
              View company
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
