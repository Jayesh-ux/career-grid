import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Search, MapPin, Grid, List, X, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import Header from "@/components/Header";
import JobCard from "@/components/JobCard";
import { Pagination } from "@/components/Pagination";
import { SALARY_MAX, useJobs } from "@/context/JobContext";
import { useAuth } from "@/context/AuthContext";

/** Values are the backend enums; labels are what users see. */
const JOB_TYPES = [
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PART_TIME", label: "Part-time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "INTERNSHIP", label: "Internship" },
  { value: "FREELANCE", label: "Freelance" },
];

const EXPERIENCE_LEVELS = [
  { value: "ENTRY", label: "Entry level" },
  { value: "JUNIOR", label: "Junior" },
  { value: "MID", label: "Mid level" },
  { value: "SENIOR", label: "Senior" },
  { value: "LEAD", label: "Lead" },
];

const lakhs = (rupees: number) => `₹${(rupees / 100000).toFixed(0)}L`;

/**
 * Public job search. The keyword, location and company come from the URL, so links
 * from the landing page and company cards arrive pre-filtered and survive refresh/back.
 * All filtering happens on the server; this page only renders one page of results.
 */
export default function FindJobs() {
  const {
    jobs,
    totalJobs,
    totalPages,
    currentPage,
    goToPage,
    updateFilters,
    clearFilters,
    filters,
    isSearching,
    sortBy,
    setSortBy,
  } = useJobs();
  const { token, user } = useAuth();
  const isJobseeker = user?.userType === "JOBSEEKER";
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewType, setViewType] = useState<"grid" | "list">("grid");

  // Drafts for the two text boxes; applied on submit, not on every keystroke.
  const [searchDraft, setSearchDraft] = useState("");
  const [locationDraft, setLocationDraft] = useState("");

  const urlSearch = searchParams.get("search") ?? "";
  const urlLocation = searchParams.get("location") ?? "";
  const urlCompanyId = Number(searchParams.get("companyId")) || undefined;
  const urlCompanyName = searchParams.get("companyName") ?? "";

  // The URL is the source of truth for keyword / location / company.
  useEffect(() => {
    setSearchDraft(urlSearch);
    setLocationDraft(urlLocation);
    updateFilters({ search: urlSearch, location: urlLocation, companyId: urlCompanyId });
  }, [urlSearch, urlLocation, urlCompanyId, updateFilters]);

  const writeUrl = (next: { search?: string; location?: string; companyId?: number; companyName?: string }) => {
    const params = new URLSearchParams();
    if (next.search?.trim()) params.set("search", next.search.trim());
    if (next.location?.trim()) params.set("location", next.location.trim());
    if (next.companyId) {
      params.set("companyId", String(next.companyId));
      if (next.companyName) params.set("companyName", next.companyName);
    }
    setSearchParams(params);
  };

  const handleSearch = (event?: React.FormEvent) => {
    event?.preventDefault();
    writeUrl({ search: searchDraft, location: locationDraft, companyId: urlCompanyId, companyName: urlCompanyName });
  };

  const handleClearAll = () => {
    setSearchDraft("");
    setLocationDraft("");
    clearFilters();
    setSearchParams(new URLSearchParams());
  };

  const selectedType = filters.jobType[0] ?? "";
  const hasActiveFilters =
    !!(urlSearch || urlLocation || urlCompanyId || selectedType || filters.experience || filters.postedDate || filters.remote) ||
    filters.salaryRange[0] > 0 ||
    filters.salaryRange[1] < SALARY_MAX;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
        {/* Search header */}
        <div className="mb-10">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-foreground/15 pb-3 mb-6">
            <div>
              <p className="eyebrow mb-2">The job index</p>
              <h1 className="text-4xl sm:text-5xl">Find work</h1>
            </div>
            {!token && (
              <p className="text-sm text-muted-foreground">
                <button
                  type="button"
                  onClick={() => navigate("/auth", { state: { from: location } })}
                  className="font-medium text-foreground link-draw"
                >
                  Sign in
                </button>{" "}
                to save jobs and apply.
              </p>
            )}
          </div>
          <form
            onSubmit={handleSearch}
            role="search"
            className="grid grid-cols-1 md:grid-cols-[1fr_auto_minmax(12rem,0.6fr)_auto] border border-foreground bg-card rounded-md overflow-hidden"
          >
            <label className="flex items-center gap-3 px-4 h-14">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                placeholder="Job title or keyword"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
                aria-label="Keyword"
              />
            </label>
            <span className="hidden md:block w-px bg-foreground/20 my-3" aria-hidden="true" />
            <label className="flex items-center gap-3 px-4 h-14 border-t border-foreground/15 md:border-t-0">
              <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                placeholder="City, e.g. Bengaluru"
                value={locationDraft}
                onChange={(e) => setLocationDraft(e.target.value)}
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
                aria-label="Location"
              />
            </label>
            <Button type="submit" variant="accent" disabled={isSearching} className="h-14 rounded-none px-8">
              {isSearching ? "Searching…" : "Search"}
            </Button>
          </form>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Filters Sidebar */}
          <div className="lg:w-1/4">
            <div className="lg:sticky lg:top-24 lg:border-r lg:border-foreground/15 lg:pr-6">
              <div className="flex items-center justify-between mb-5 border-b border-foreground pb-2">
                <h2 className="font-display text-xl">Refine</h2>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={handleClearAll}>
                    Clear all
                  </Button>
                )}
              </div>

              {/* Job Type: the API filters on one type, so ticking a box replaces the choice */}
              <div className="mb-6">
                <h3 className="eyebrow mb-3">Job type</h3>
                <div className="space-y-2">
                  {JOB_TYPES.map((type) => (
                    <div key={type.value} className="flex items-center space-x-2">
                      <Checkbox
                        id={`type-${type.value}`}
                        checked={selectedType === type.value}
                        onCheckedChange={(checked) => updateFilters({ jobType: checked ? [type.value] : [] })}
                      />
                      <label htmlFor={`type-${type.value}`} className="text-sm cursor-pointer">
                        {type.label}
                      </label>
                    </div>
                  ))}
                  <div className="flex items-center space-x-2 pt-2">
                    <Checkbox
                      id="remote-only"
                      checked={filters.remote}
                      onCheckedChange={(checked) => updateFilters({ remote: checked === true })}
                    />
                    <label htmlFor="remote-only" className="text-sm cursor-pointer">
                      Remote only
                    </label>
                  </div>
                </div>
              </div>

              {/* Experience Level */}
              <div className="mb-6">
                <h3 className="eyebrow mb-3">Experience level</h3>
                <Select
                  value={filters.experience || "any"}
                  onValueChange={(value) => updateFilters({ experience: value === "any" ? "" : value })}
                >
                  <SelectTrigger aria-label="Experience level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any level</SelectItem>
                    {EXPERIENCE_LEVELS.map((level) => (
                      <SelectItem key={level.value} value={level.value}>
                        {level.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Salary Range (annual, INR) */}
              <div className="mb-6">
                <h3 className="eyebrow mb-3">Salary (per year)</h3>
                <div className="px-2">
                  <Slider
                    value={filters.salaryRange}
                    onValueChange={(value) => updateFilters({ salaryRange: value as [number, number] })}
                    max={SALARY_MAX}
                    min={0}
                    step={100000}
                    className="mb-2"
                    aria-label="Salary range"
                  />
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>{filters.salaryRange[0] > 0 ? lakhs(filters.salaryRange[0]) : "Any"}</span>
                    <span>
                      {filters.salaryRange[1] < SALARY_MAX ? lakhs(filters.salaryRange[1]) : `${lakhs(SALARY_MAX)}+`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Date Posted */}
              <div className="mb-2">
                <h3 className="eyebrow mb-3">Date posted</h3>
                <Select
                  value={filters.postedDate || "any"}
                  onValueChange={(value) => updateFilters({ postedDate: value === "any" ? "" : value })}
                >
                  <SelectTrigger aria-label="Date posted">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any time</SelectItem>
                    <SelectItem value="24hours">Last 24 hours</SelectItem>
                    <SelectItem value="week">Last 7 days</SelectItem>
                    <SelectItem value="month">Last 30 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Results Area */}
          <div className="lg:w-3/4">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-muted-foreground">
                  {isSearching ? "Searching…" : `${totalJobs} job${totalJobs === 1 ? "" : "s"} found`}
                </p>
                {urlCompanyId && (
                  <Badge variant="secondary" className="gap-1">
                    {urlCompanyName || "Selected company"}
                    <button
                      aria-label="Remove company filter"
                      onClick={() => writeUrl({ search: urlSearch, location: urlLocation })}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isJobseeker && (urlSearch || urlLocation) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const params = new URLSearchParams({ new: "1" });
                      if (urlSearch) params.set("keywords", urlSearch);
                      if (urlLocation) params.set("location", urlLocation);
                      navigate(`/alerts?${params.toString()}`);
                    }}
                  >
                    <BellRing className="h-4 w-4" /> Create alert
                  </Button>
                )}
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-40" aria-label="Sort by">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Newest</SelectItem>
                    <SelectItem value="salary">Highest salary</SelectItem>
                    <SelectItem value="deadline">Closing soon</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex rounded-md border border-foreground/70 overflow-hidden">
                  <Button
                    variant={viewType === "grid" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setViewType("grid")}
                    className="rounded-none"
                    aria-label="Grid view"
                  >
                    <Grid className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewType === "list" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setViewType("list")}
                    className="rounded-none"
                    aria-label="List view"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Keep previous results visible (dimmed) while a new page loads */}
            <div
              className={`grid gap-4 ${viewType === "grid" ? "md:grid-cols-2" : "grid-cols-1"} ${
                isSearching && jobs.length > 0 ? "opacity-60 transition-opacity" : ""
              }`}
            >
              {isSearching && jobs.length === 0 ? (
                <div className="col-span-full text-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-foreground/20 border-t-foreground mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Loading jobs...</p>
                </div>
              ) : (
                jobs.map((job) => <JobCard key={job.id} job={job} />)
              )}
            </div>

            {!isSearching && jobs.length === 0 && (
              <div className="text-center py-12">
                <p className="eyebrow mb-3">Nothing on the index</p>
                <h3 className="text-3xl mb-2">No jobs found</h3>
                <p className="text-muted-foreground mb-4">
                  {hasActiveFilters ? "Try a different keyword or loosen your filters." : "No open roles right now. Check back soon."}
                </p>
                {hasActiveFilters && (
                  <Button variant="outline" onClick={handleClearAll}>
                    Clear all filters
                  </Button>
                )}
              </div>
            )}

            <div className="mt-8">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(next) => {
                  goToPage(next);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                isLoading={isSearching}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
