/**
 * Companies list page.
 * Shows paginated list of companies with search and filtering.
 *
 * Modified to tolerate different paginated response shapes:
 * - { companies: CompanyResponse[] }
 * - { content: CompanyResponse[] }
 * - { items: CompanyResponse[] }
 * - [] (array returned directly)
 *
 * It also logs the raw response (remove the console.log when confirmed).
 */

import { contactHref } from '@/lib/contact';
import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toArray } from '@/lib/pagination';
import type { CompanyResponse } from '@/lib/services/profileService';
import { useCompanies, useSearchCompanies } from '@/hooks/useCompanies';
import { useAuth } from '@/context/AuthContext';
import { useMyEmployerProfile } from '@/hooks/useEmployerProfile';
import { CompanyCard } from '@/components/CompanyCard';
import { Pagination } from '@/components/Pagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

export function CompaniesListPage() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [pageSize] = useState<number>(10);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const { data, isLoading, error } = useCompanies(currentPage, pageSize);

  // The service already normalises Spring `Page` / HAL / bare-array payloads.
  // Derived with useMemo: toArray returns a fresh array each render, so feeding it
  // into an effect that sets state re-rendered forever.
  const companies = useMemo(() => toArray<CompanyResponse>(data), [data]);

  // Search the whole directory on the server, not just the page currently loaded.
  const trimmed = searchTerm.trim();
  const { data: searchResults = [], isLoading: isSearching } = useSearchCompanies(trimmed);
  const filteredCompanies = trimmed ? searchResults : companies;
  const { user } = useAuth();
  const isEmployer = user?.userType === 'EMPLOYER';
  const { data: employerProfile, isLoading: employerLoading } = useMyEmployerProfile({ enabled: isEmployer });
  // Company registration happens during employer profile set-up, so only offer it then.
  const canRegisterCompany = isEmployer && !employerLoading && !employerProfile;

  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(0); // Reset to first page on search
  };

  if (error) {
    // The inline message is enough; a toast here fired again on every re-render.
    return (
      <div className="container mx-auto px-4 py-8">
        <p className="text-destructive">Error loading companies. Please try again.</p>
      </div>
    );
  }

  // If your API returns page info under a different key, adapt this accordingly.
  // Spring's Page puts totalPages at the top level; newer PagedModel nests it under `page`.
  const paged = data as { totalPages?: number; page?: { totalPages?: number } } | undefined;
  const totalPages = paged?.totalPages ?? paged?.page?.totalPages ?? 1;
  const displayCompanies = searchTerm.trim() ? filteredCompanies : companies;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-4xl sm:text-[2.75rem] leading-[1.1]">Companies</h1>
        {canRegisterCompany && (
          // Companies are onboarded by the CareerGrid team.
          <Button variant="outline" asChild><a href={contactHref({ topic: 'listing' })}>List your company</a></Button>
        )}
      </div>

      <div className="mb-6">
        <Input
          type="search"
          placeholder="Search companies by name, industry, or location..."
          className="max-w-md"
          value={searchTerm}
          onChange={(e) => handleSearch(e.target.value)}
        />
        {searchTerm && (
          <p className="text-sm text-muted-foreground mt-2">
            Found {displayCompanies.length} company(ies) matching "{searchTerm}"
          </p>
        )}
      </div>

      {isLoading || (trimmed && isSearching) ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : displayCompanies.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            {searchTerm ? "No companies found matching your search." : "No companies found."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            {displayCompanies.map((company) => (
              <CompanyCard
                key={company.companyId}
                company={company}
                onViewDetails={(id: number | string) => navigate(`/companies/${id}`)}
              />
            ))}
          </div>

          {!searchTerm && (
            <div className="flex justify-center">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                isLoading={isLoading}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
