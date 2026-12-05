import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from 'react';
import {
  browseJobs,
  getJobById as fetchJobById,
  getSavedJobs,
  getMyApplications,
  getCandidateInterviews,
  saveJob as saveJobApi,
  unsaveJob as unsaveJobApi,
  applyToJob as applyToJobApi,
  type ApplicationSummaryResponse,
  type InterviewResponse,
  type JobResponse,
  type JobSearchRequest,
  type SavedJobResponse,
} from '@/lib/services/jobService';
import { getAllCompanies, type CompanyResponse } from '@/lib/services/profileService';
import { toArray } from '@/lib/pagination';
import {
  formatExperience,
  formatPostedAt,
  formatSalaryRange,
  humanizeEnum,
} from '@/lib/jobDisplay';
import { useAuth } from '@/context/AuthContext';

/**
 * Shared job browsing/application state.
 *
 * Two things this fixes versus the previous JavaScript version:
 *  - the authenticated fetches (saved jobs, applications, interviews) are gated
 *    on a token, so an anonymous visitor no longer fires three 401s on mount;
 *  - `getJobById` calls the API instead of searching only the current page,
 *    which is why job detail always rendered "Job Not Found".
 */

export interface JobFilters {
  search: string;
  location: string;
  /** Employment type enums (FULL_TIME, ...). The API filters on one, so this holds 0 or 1. */
  jobType: string[];
  /** Annual salary in rupees; the ends of the range mean "no limit". */
  salaryRange: [number, number];
  /** ENTRY | JUNIOR | MID | SENIOR | LEAD, or '' for any. */
  experience: string;
  /** '24hours' | 'week' | 'month', or '' for any time. */
  postedDate: string;
  remote: boolean;
  /** Only jobs from this company (used by "View Jobs" on company cards). */
  companyId?: number;
}

/** Upper end of the salary slider: ₹50 LPA. At the maximum the filter is off. */
export const SALARY_MAX = 5_000_000;

const POSTED_WITHIN_DAYS: Record<string, number> = { '24hours': 1, week: 7, month: 30 };

const SORTS: Record<string, Pick<JobSearchRequest, 'sortBy' | 'sortDirection'>> = {
  newest: { sortBy: 'postedAt', sortDirection: 'DESC' },
  salary: { sortBy: 'salary', sortDirection: 'DESC' },
  deadline: { sortBy: 'deadline', sortDirection: 'ASC' },
};

/** The single place filters become an API query, so every filter actually reaches the server. */
const toCriteria = (filters: JobFilters, sortBy: string): Partial<JobSearchRequest> => ({
  jobTitle: filters.search.trim() || undefined,
  location: filters.location.trim() || undefined,
  isRemote: filters.remote || undefined,
  employmentType: filters.jobType[0] || undefined,
  experienceLevel: filters.experience || undefined,
  minSalary: filters.salaryRange[0] > 0 ? filters.salaryRange[0] : undefined,
  maxSalary: filters.salaryRange[1] < SALARY_MAX ? filters.salaryRange[1] : undefined,
  postedWithinDays: POSTED_WITHIN_DAYS[filters.postedDate],
  companyId: filters.companyId,
  ...(SORTS[sortBy] ?? SORTS.newest),
});

/**
 * A job as the job pages consume it: the raw DTO, the caller's relationship to
 * it, plus presentation-ready aliases.
 *
 * The aliases exist because the pages were originally written against mock data
 * (`title`, `salary`, `requiredSkills`, ...) while the API returns `jobTitle`,
 * `minSalary`/`maxSalary`, `skills`. Deriving them once here keeps the formatting
 * identical everywhere instead of scattering it through the JSX.
 */
export type JobWithStatus = Omit<JobResponse, 'skills'> & {
  /** The raw skill requirements, kept under a separate name. */
  jobSkills: JobResponse['skills'];

  applied: boolean;
  applicationStatus: string | null;
  saved: boolean;

  id: number;
  title: string;
  company: string;
  employerVerified: boolean | null;
  location: string;
  type: string;
  jobType: string;
  experience: string;
  salary: string;
  description: string;
  posted: string;
  remote: boolean;
  skills: string[];
  requiredSkills: string[];
};

interface JobContextValue {
  jobs: JobWithStatus[];
  companies: CompanyResponse[];
  savedJobs: SavedJobResponse[];
  appliedJobs: ApplicationSummaryResponse[];
  interviews: InterviewResponse[];
  filters: JobFilters;
  sortBy: string;

  currentPage: number;
  pageSize: number;
  totalJobs: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;

  loading: boolean;
  isSearching: boolean;
  isLoadingSaved: boolean;
  isLoadingApplications: boolean;
  isLoadingInterviews: boolean;
  isSaving: boolean;
  isUnsaving: boolean;
  isApplying: boolean;

  updateFilters: (next: Partial<JobFilters>) => void;
  clearFilters: () => void;
  searchJobs: (criteria: Partial<JobSearchRequest>) => void;
  setSortBy: (value: string) => void;
  saveJob: (jobId: number) => Promise<boolean>;
  unsaveJob: (jobId: number) => Promise<boolean>;
  applyToJob: (jobId: number, data?: { coverLetter?: string }) => Promise<boolean>;
  getFilteredJobs: () => JobWithStatus[];
  getJobById: (jobId: number) => Promise<JobResponse | null>;
  refreshSavedJobs: () => Promise<void>;
  refreshApplications: () => Promise<void>;
  refreshInterviews: () => Promise<void>;
  goToNextPage: () => void;
  goToPreviousPage: () => void;
  goToPage: (page: number) => void;
}

const DEFAULT_FILTERS: JobFilters = {
  search: '',
  location: '',
  jobType: [],
  salaryRange: [0, SALARY_MAX],
  experience: '',
  postedDate: '',
  remote: false,
};

const JobContext = createContext<JobContextValue | undefined>(undefined);

export const useJobs = (): JobContextValue => {
  const context = useContext(JobContext);
  if (!context) {
    throw new Error('useJobs must be used within a JobProvider');
  }
  return context;
};

/** Kept as a named export because some modules import `useJob`. */
export const useJob = useJobs;

export const JobProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { token, user } = useAuth();
  // Saved jobs, applications and interviews only exist for jobseekers; the job
  // service rejects these calls for employers.
  const isJobseeker = !!token && user?.userType === 'JOBSEEKER';

  const [jobs, setJobs] = useState<JobResponse[]>([]);
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJobResponse[]>([]);
  const [appliedJobs, setAppliedJobs] = useState<ApplicationSummaryResponse[]>([]);
  const [interviews, setInterviews] = useState<InterviewResponse[]>([]);

  const [filters, setFilters] = useState<JobFilters>(DEFAULT_FILTERS);
  const [sortBy, setSortByState] = useState('newest');
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  // Derived, never stored separately, so it can't drift from the filter UI.
  const searchCriteria = useMemo<Partial<JobSearchRequest>>(
    () => ({ ...toCriteria(filters, sortBy), page, size: PAGE_SIZE }),
    [filters, sortBy, page]
  );
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [isLoadingApplications, setIsLoadingApplications] = useState(false);
  const [isLoadingInterviews, setIsLoadingInterviews] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  // ---- Public job listing (works signed out) ----
  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setIsSearching(true);
      try {
        const result = await browseJobs(searchCriteria);
        if (cancelled) return;
        setJobs(toArray(result));
        setTotalElements(result?.totalElements ?? 0);
        setTotalPages(result?.totalPages ?? 0);
      } catch (error) {
        if (!cancelled) console.error('Failed to load jobs:', error);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [searchCriteria]);

  // ---- Public company listing ----
  useEffect(() => {
    let cancelled = false;
    getAllCompanies(0, 12)
      .then((result) => {
        if (!cancelled) setCompanies(result);
      })
      .catch((error) => console.error('Failed to load companies:', error));
    return () => {
      cancelled = true;
    };
  }, []);

  /** Before the jobseeker creates a profile these endpoints answer 400/404; treat as empty. */
  const logUnlessNoProfile = (label: string, error: unknown) => {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status !== 400 && status !== 404) console.error(label, error);
  };

  const refreshSavedJobs = useCallback(async () => {
    if (!isJobseeker) {
      setSavedJobs([]);
      return;
    }
    setIsLoadingSaved(true);
    try {
      setSavedJobs(toArray(await getSavedJobs(0, 50)));
    } catch (error) {
      logUnlessNoProfile('Failed to load saved jobs:', error);
    } finally {
      setIsLoadingSaved(false);
    }
  }, [isJobseeker]);

  const refreshApplications = useCallback(async () => {
    if (!isJobseeker) {
      setAppliedJobs([]);
      return;
    }
    setIsLoadingApplications(true);
    try {
      setAppliedJobs(toArray(await getMyApplications(0, 50)));
    } catch (error) {
      logUnlessNoProfile('Failed to load applications:', error);
    } finally {
      setIsLoadingApplications(false);
    }
  }, [isJobseeker]);

  const refreshInterviews = useCallback(async () => {
    if (!isJobseeker) {
      setInterviews([]);
      return;
    }
    setIsLoadingInterviews(true);
    try {
      setInterviews(toArray(await getCandidateInterviews(0, 20)));
    } catch (error) {
      logUnlessNoProfile('Failed to load interviews:', error);
    } finally {
      setIsLoadingInterviews(false);
    }
  }, [isJobseeker]);

  // ---- Jobseeker data, only once a jobseeker is signed in ----
  useEffect(() => {
    if (!isJobseeker) {
      setSavedJobs([]);
      setAppliedJobs([]);
      setInterviews([]);
      return;
    }

    void refreshSavedJobs();
    void refreshApplications();
    void refreshInterviews();
  }, [isJobseeker, refreshSavedJobs, refreshApplications, refreshInterviews]);

  const jobsWithStatus = useMemo<JobWithStatus[]>(() => {
    const savedIds = new Set(savedJobs.map((entry) => entry.jobId));

    return jobs.map((job): JobWithStatus => {
      const application = appliedJobs.find((app) => app.jobId === job.jobId);
      const skillNames = (job.skills ?? [])
        .map((skill) => skill.skillName)
        .filter((name): name is string => !!name);

      return {
        ...job,
        applied: !!application,
        applicationStatus: application?.applicationStatus ?? null,
        saved: savedIds.has(job.jobId),

        id: job.jobId,
        title: job.jobTitle,
        company: job.companyName || 'Confidential',
        employerVerified: job.employerVerified ?? null,
        location: job.jobLocation,
        type: humanizeEnum(job.employmentType),
        jobType: humanizeEnum(job.employmentType),
        experience: formatExperience(job.minExperienceYears, job.maxExperienceYears),
        salary: formatSalaryRange(job.minSalary, job.maxSalary),
        description: job.jobDescription,
        posted: formatPostedAt(job.postedAt),
        remote: job.isRemote,
        jobSkills: job.skills,
        skills: skillNames,
        requiredSkills: skillNames,
      };
    });
  }, [jobs, appliedJobs, savedJobs]);

  const updateFilters = useCallback((next: Partial<JobFilters>) => {
    setFilters((prev) => ({ ...prev, ...next }));
    setPage(0);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setPage(0);
  }, []);

  const setSortBy = useCallback((value: string) => {
    setSortByState(value);
    setPage(0);
  }, []);

  /** Kept for callers that search by API field names. */
  const searchJobs = useCallback((criteria: Partial<JobSearchRequest>) => {
    setFilters((prev) => ({
      ...prev,
      search: criteria.jobTitle ?? prev.search,
      location: criteria.location ?? prev.location,
    }));
    setPage(0);
  }, []);

  const saveJob = useCallback(
    async (jobId: number) => {
      setIsMutating(true);
      try {
        await saveJobApi(jobId);
        await refreshSavedJobs();
        return true;
      } finally {
        setIsMutating(false);
      }
    },
    [refreshSavedJobs]
  );

  const unsaveJob = useCallback(
    async (jobId: number) => {
      setIsMutating(true);
      try {
        await unsaveJobApi(jobId);
        setSavedJobs((prev) => prev.filter((entry) => entry.jobId !== jobId));
        return true;
      } finally {
        setIsMutating(false);
      }
    },
    []
  );

  const applyToJob = useCallback(
    async (jobId: number, data: { coverLetter?: string } = {}) => {
      setIsMutating(true);
      try {
        await applyToJobApi(jobId, data.coverLetter ?? '');
        await refreshApplications();
        return true;
      } finally {
        setIsMutating(false);
      }
    },
    [refreshApplications]
  );

  const getFilteredJobs = useCallback(() => jobsWithStatus, [jobsWithStatus]);

  /** Always asks the API — the job may not be on the page currently in memory. */
  const getJobById = useCallback(async (jobId: number): Promise<JobResponse | null> => {
    try {
      return await fetchJobById(jobId);
    } catch (error) {
      console.error('Failed to load job:', error);
      return null;
    }
  }, []);

  const goToPage = useCallback((next: number) => setPage(Math.max(0, next)), []);

  const currentPage = page;
  const pageSize = PAGE_SIZE;

  const value = useMemo<JobContextValue>(
    () => ({
      jobs: jobsWithStatus,
      companies,
      savedJobs,
      appliedJobs,
      interviews,
      filters,
      sortBy,

      currentPage,
      pageSize,
      totalJobs: totalElements,
      totalPages,
      hasNextPage: currentPage + 1 < totalPages,
      hasPreviousPage: currentPage > 0,

      loading: isSearching || isMutating,
      isSearching,
      isLoadingSaved,
      isLoadingApplications,
      isLoadingInterviews,
      isSaving: isMutating,
      isUnsaving: isMutating,
      isApplying: isMutating,

      updateFilters,
      clearFilters,
      searchJobs,
      setSortBy,
      saveJob,
      unsaveJob,
      applyToJob,
      getFilteredJobs,
      getJobById,
      refreshSavedJobs,
      refreshApplications,
      refreshInterviews,
      goToNextPage: () => goToPage(currentPage + 1),
      goToPreviousPage: () => goToPage(Math.max(0, currentPage - 1)),
      goToPage,
    }),
    [
      jobsWithStatus,
      companies,
      savedJobs,
      appliedJobs,
      interviews,
      filters,
      sortBy,
      currentPage,
      pageSize,
      totalElements,
      totalPages,
      isSearching,
      isMutating,
      isLoadingSaved,
      isLoadingApplications,
      isLoadingInterviews,
      updateFilters,
      clearFilters,
      searchJobs,
      saveJob,
      unsaveJob,
      applyToJob,
      getFilteredJobs,
      getJobById,
      refreshSavedJobs,
      refreshApplications,
      refreshInterviews,
      goToPage,
    ]
  );

  return <JobContext.Provider value={value}>{children}</JobContext.Provider>;
};
