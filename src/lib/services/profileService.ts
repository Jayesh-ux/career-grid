import { jobApi, profileApi } from '../apiClient';
import { toArray, type PaginatedResponse } from '@/lib/pagination';

/**
 * Profile service client.
 *
 * Domain types come from `src/api/types/openapi.ts`, which is generated from the
 * profile service's OpenAPI document. They used to be hand-duplicated here and had
 * drifted (e.g. EmploymentType was FULLTIME locally but FULL_TIME on the server),
 * so the generated types are re-exported instead.
 */
import {
  CompanySize,
  EmployerCompanySize,
  EmploymentStatus,
  EmploymentType,
  Gender,
  NoticePeriod,
  ProficiencyLevel,
} from '@/api/types/openapi';
import type {
  AddEducationRequest,
  AddSkillRequest,
  AddWorkExperienceRequest,
  CompanyResponse,
  CompanyReviewResponse,
  CreateCompanyRequest,
  CreateCompanyReviewRequest,
  CreateEmployerProfileRequest,
  CreateJobseekerProfileRequest,
  EducationResponse,
  EmployerProfileResponse,
  JobseekerProfileResponse,
  JobseekerSkillResponse,
  ProfileCompletionResponse,
  ProfileSummaryResponse,
  SkillResponse as MasterSkill,
  UpdateCompanyRequest,
  UpdateEducationRequest,
  UpdateEmployerProfileRequest,
  UpdateJobseekerProfileRequest,
  UpdateWorkExperienceRequest,
  WorkExperienceResponse,
} from '@/api/types/openapi';

export {
  CompanySize,
  EmployerCompanySize,
  EmploymentStatus,
  EmploymentType,
  Gender,
  NoticePeriod,
  ProficiencyLevel,
};

export type {
  AddEducationRequest,
  AddSkillRequest,
  AddWorkExperienceRequest,
  CompanyResponse,
  CompanyReviewResponse,
  CreateCompanyRequest,
  CreateCompanyReviewRequest,
  CreateEmployerProfileRequest,
  CreateJobseekerProfileRequest,
  EducationResponse,
  EmployerProfileResponse,
  JobseekerProfileResponse,
  JobseekerSkillResponse,
  MasterSkill,
  ProfileCompletionResponse,
  ProfileSummaryResponse,
  UpdateCompanyRequest,
  UpdateEducationRequest,
  UpdateEmployerProfileRequest,
  UpdateJobseekerProfileRequest,
  UpdateWorkExperienceRequest,
  WorkExperienceResponse,
};

/** A jobseeker's own skill entry (distinct from the catalogue entry, MasterSkill). */
export type SkillResponse = JobseekerSkillResponse;

/** Legacy local names kept so existing call sites keep compiling. */
export type CreateSkillRequest = AddSkillRequest;
export type CreateEducationRequest = AddEducationRequest;
export type CreateWorkExperienceRequest = AddWorkExperienceRequest;
export type CreateReviewRequest = CreateCompanyReviewRequest;


// ============================================
// JOBSEEKER PROFILE
// ============================================

// Create jobseeker profile
export const createJobseekerProfile = async (
  data: CreateJobseekerProfileRequest
): Promise<JobseekerProfileResponse> => {
  const response = await profileApi.post<JobseekerProfileResponse>(
    '/api/v1/profiles/jobseeker',
    data
  );
  return response.data;
};

// Get my jobseeker profile
export const getMyJobseekerProfile = async (): Promise<JobseekerProfileResponse> => {
  const response = await profileApi.get<JobseekerProfileResponse>(
    '/api/v1/profiles/jobseeker/me'
  );
  return response.data;
};

// Get jobseeker profile by ID (public viewing)
/** A candidate's profile with skills, education and experience (for employers). */
export interface CandidateSummary {
  profile: JobseekerProfileResponse;
  skills: JobseekerSkillResponse[];
  education: EducationResponse[];
  experience: WorkExperienceResponse[];
}

/**
 * The applicant behind one of the employer's applications. Served by job-service, which
 * checks the employer owns the job; profile-service no longer serves profiles to employers.
 */
export const getApplicationCandidate = async (applicationId: number): Promise<CandidateSummary> => {
  const response = await jobApi.get<CandidateSummary>(`/api/v1/applications/${applicationId}/candidate`);
  return response.data;
};

export const getJobseekerProfileById = async (
  profileId: number
): Promise<JobseekerProfileResponse> => {
  const response = await profileApi.get<JobseekerProfileResponse>(
    `/api/v1/profiles/jobseeker/${profileId}`
  );
  return response.data;
};

// Update my jobseeker profile
export const updateMyJobseekerProfile = async (
  data: Partial<CreateJobseekerProfileRequest>
): Promise<JobseekerProfileResponse> => {
  const response = await profileApi.put<JobseekerProfileResponse>(
    '/api/v1/profiles/jobseeker/me',
    data
  );
  return response.data;
};

// Delete my jobseeker profile
export const deleteMyJobseekerProfile = async (): Promise<void> => {
  await profileApi.delete('/api/v1/profiles/jobseeker/me');
};

// Check if jobseeker profile exists
export const checkJobseekerProfileExists = async (): Promise<boolean> => {
  const response = await profileApi.get<boolean>('/api/v1/profiles/jobseeker/exists');
  return response.data;
};

// Get profile completion percentage
export const getJobseekerCompletion = async (): Promise<ProfileCompletionResponse> => {
  // The endpoint returns a bare percentage (e.g. `75`); normalise to the object shape.
  const response = await profileApi.get<ProfileCompletionResponse | number>(
    '/api/v1/profiles/jobseeker/me/completion'
  );
  const data = response.data;
  return typeof data === 'number'
    ? { profileId: 0, percentage: data, completedSections: [], missingFields: [] }
    : data;
};

// Get complete profile summary
export const getJobseekerSummary = async (): Promise<ProfileSummaryResponse> => {
  const response = await profileApi.get<ProfileSummaryResponse>(
    '/api/v1/profiles/jobseeker/me/summary'
  );
  return response.data;
};

// ============================================
// EMPLOYER PROFILE
// ============================================

// Create employer profile
export const createEmployerProfile = async (
  data: CreateEmployerProfileRequest
): Promise<EmployerProfileResponse> => {
  const response = await profileApi.post<EmployerProfileResponse>(
    '/api/v1/profiles/employer',
    data
  );
  return response.data;
};

// Get my employer profile
export const getMyEmployerProfile = async (): Promise<EmployerProfileResponse> => {
  const response = await profileApi.get<EmployerProfileResponse>(
    '/api/v1/profiles/employer/me'
  );
  return response.data;
};

// Get employer profile by ID
export const getEmployerProfileById = async (
  employerId: number
): Promise<EmployerProfileResponse> => {
  const response = await profileApi.get<EmployerProfileResponse>(
    `/api/v1/profiles/employer/${employerId}`
  );
  return response.data;
};

// Update my employer profile
export const updateMyEmployerProfile = async (
  data: Partial<CreateEmployerProfileRequest>
): Promise<EmployerProfileResponse> => {
  const response = await profileApi.put<EmployerProfileResponse>(
    '/api/v1/profiles/employer/me',
    data
  );
  return response.data;
};

// Delete my employer profile
export const deleteMyEmployerProfile = async (): Promise<void> => {
  await profileApi.delete('/api/v1/profiles/employer/me');
};

// Check if employer profile exists
export const checkEmployerProfileExists = async (): Promise<boolean> => {
  const response = await profileApi.get<boolean>('/api/v1/profiles/employer/exists');
  return response.data;
};

// ============================================
// SKILLS
// ============================================

// Get the master skill catalogue. Public — no token required.
export const getAllSkills = async (page = 0, size = 50): Promise<MasterSkill[]> => {
  const response = await profileApi.get<MasterSkill[] | PaginatedResponse<MasterSkill>>(
    `/api/v1/profiles/jobseeker/skills/catalog?page=${page}&size=${size}`
  );
  return toArray<MasterSkill>(response.data);
};

export const getSkillById = async (skillId: number): Promise<MasterSkill> => {
  const response = await profileApi.get<MasterSkill>(
    `/api/v1/profiles/jobseeker/skills/catalog/${skillId}`
  );
  return response.data;
};

/**
 * The catalogue has no server-side search endpoint, so filter the fetched page
 * client-side rather than calling a route that does not exist.
 */
export const searchSkills = async (name: string): Promise<MasterSkill[]> => {
  const skills = await getAllSkills(0, 200);
  const needle = name.trim().toLowerCase();
  if (!needle) return skills;
  return skills.filter((skill) => skill.skillName?.toLowerCase().includes(needle));
};

// Add skill to profile
export const addSkillToProfile = async (
  data: CreateSkillRequest
): Promise<SkillResponse> => {
  const response = await profileApi.post<SkillResponse>(
    '/api/v1/profiles/jobseeker/skills',
    data
  );
  return response.data;
};

// Get my skills
export const getMySkills = async (): Promise<SkillResponse[]> => {
  const response = await profileApi.get<SkillResponse[]>(
    '/api/v1/profiles/jobseeker/skills'
  );
  return response.data;
};

// Delete skill
export const deleteSkill = async (id: number): Promise<void> => {
  await profileApi.delete(`/api/v1/profiles/jobseeker/skills/${id}`);
};

// ============================================
// EDUCATION
// ============================================

// Add education
export const addEducation = async (
  data: CreateEducationRequest
): Promise<EducationResponse> => {
  const response = await profileApi.post<EducationResponse>(
    '/api/v1/profiles/jobseeker/education',
    data
  );
  return response.data;
};

// Get my education
export const getMyEducation = async (): Promise<EducationResponse[]> => {
  const response = await profileApi.get<EducationResponse[]>(
    '/api/v1/profiles/jobseeker/education'
  );
  return response.data;
};

// Update education
export const updateEducation = async (
  educationId: number,
  data: Partial<CreateEducationRequest>
): Promise<EducationResponse> => {
  const response = await profileApi.put<EducationResponse>(
    `/api/v1/profiles/jobseeker/education/${educationId}`,
    data
  );
  return response.data;
};

// Delete education
export const deleteEducation = async (educationId: number): Promise<void> => {
  await profileApi.delete(`/api/v1/profiles/jobseeker/education/${educationId}`);
};

// ============================================
// WORK EXPERIENCE
// ============================================

// Add work experience
export const addWorkExperience = async (
  data: CreateWorkExperienceRequest
): Promise<WorkExperienceResponse> => {
  const response = await profileApi.post<WorkExperienceResponse>(
    '/api/v1/profiles/jobseeker/experience',
    data
  );
  return response.data;
};

// Get my work experience
export const getMyWorkExperience = async (): Promise<WorkExperienceResponse[]> => {
  const response = await profileApi.get<WorkExperienceResponse[]>(
    '/api/v1/profiles/jobseeker/experience'
  );
  return response.data;
};

// Update work experience
export const updateWorkExperience = async (
  experienceId: number,
  data: Partial<CreateWorkExperienceRequest>
): Promise<WorkExperienceResponse> => {
  const response = await profileApi.put<WorkExperienceResponse>(
    `/api/v1/profiles/jobseeker/experience/${experienceId}`,
    data
  );
  return response.data;
};

// Delete work experience
export const deleteWorkExperience = async (experienceId: number): Promise<void> => {
  await profileApi.delete(`/api/v1/profiles/jobseeker/experience/${experienceId}`);
};

// ============================================
// COMPANIES
// ============================================

// Create company
export const createCompany = async (
  data: CreateCompanyRequest
): Promise<CompanyResponse> => {
  const response = await profileApi.post<CompanyResponse>('/api/v1/companies', data);
  return response.data;
};

// Get company by ID
export const getCompanyById = async (companyId: number): Promise<CompanyResponse> => {
  const response = await profileApi.get<CompanyResponse>(`/api/v1/companies/${companyId}`);
  return response.data;
};

// Get all companies
/**
 * Paged company listing. Public — no token required.
 *
 * The endpoint returns a Spring `Page`, so the payload is normalised to an array
 * here; use {@link getAllCompaniesPage} when the page metadata is needed.
 */
export const getAllCompanies = async (
  page = 0,
  size = 10
): Promise<CompanyResponse[]> => {
  const response = await profileApi.get<PaginatedResponse<CompanyResponse> | CompanyResponse[]>(
    `/api/v1/companies?page=${page}&size=${size}`
  );
  return toArray<CompanyResponse>(response.data);
};

export const getAllCompaniesPage = async (
  page = 0,
  size = 10
): Promise<PaginatedResponse<CompanyResponse> | CompanyResponse[]> => {
  const response = await profileApi.get<PaginatedResponse<CompanyResponse> | CompanyResponse[]>(
    `/api/v1/companies?page=${page}&size=${size}`
  );
  return response.data;
};

// Search companies
export const searchCompanies = async (name: string): Promise<CompanyResponse[]> => {
  const response = await profileApi.get<CompanyResponse[]>(
    `/api/v1/companies/search?name=${encodeURIComponent(name)}`
  );
  return response.data;
};

// Get my companies
export const getMyCompanies = async (): Promise<CompanyResponse[]> => {
  const response = await profileApi.get<CompanyResponse[]>('/api/v1/companies/my-companies');
  return response.data;
};

// Update company
export const updateCompany = async (
  companyId: number,
  data: Partial<CreateCompanyRequest>
): Promise<CompanyResponse> => {
  const response = await profileApi.put<CompanyResponse>(
    `/api/v1/companies/${companyId}`,
    data
  );
  return response.data;
};

// Delete company
export const deleteCompany = async (companyId: number): Promise<void> => {
  await profileApi.delete(`/api/v1/companies/${companyId}`);
};

// ============================================
// COMPANY REVIEWS
// ============================================

// Submit review
export const submitCompanyReview = async (
  companyId: number,
  data: CreateReviewRequest
): Promise<CompanyReviewResponse> => {
  const response = await profileApi.post<CompanyReviewResponse>(
    `/api/v1/companies/${companyId}/reviews`,
    data
  );
  return response.data;
};

// Get company reviews
export const getCompanyReviews = async (
  companyId: number,
  onlyApproved = true
): Promise<CompanyReviewResponse[]> => {
  const response = await profileApi.get<CompanyReviewResponse[]>(
    `/api/v1/companies/${companyId}/reviews?onlyApproved=${onlyApproved}`
  );
  return response.data;
};

// Get my reviews
export const getMyReviews = async (): Promise<CompanyReviewResponse[]> => {
  const response = await profileApi.get<CompanyReviewResponse[]>(
    '/api/v1/companies/reviews/my-reviews'
  );
  return response.data;
};

// Update review
export const updateReview = async (
  reviewId: number,
  data: Partial<CreateReviewRequest>
): Promise<CompanyReviewResponse> => {
  const response = await profileApi.put<CompanyReviewResponse>(
    `/api/v1/companies/reviews/${reviewId}`,
    data
  );
  return response.data;
};

// Delete review
export const approveReview = async (reviewId: number): Promise<CompanyReviewResponse> => {
  const response = await profileApi.patch<CompanyReviewResponse>(
    `/api/v1/companies/reviews/${reviewId}/approve`
  );
  return response.data;
};

export const rejectReview = async (reviewId: number): Promise<CompanyReviewResponse> => {
  const response = await profileApi.patch<CompanyReviewResponse>(
    `/api/v1/companies/reviews/${reviewId}/reject`
  );
  return response.data;
};

export const deleteReview = async (reviewId: number): Promise<void> => {
  await profileApi.delete(`/api/v1/companies/reviews/${reviewId}`);
};


/**
 * Employers linked to a company. Restricted to the company admin server-side —
 * it lists staff, and drives subscription seat management.
 */
export const getCompanyEmployers = async (
  companyId: number,
  page = 0,
  size = 50
): Promise<EmployerProfileResponse[]> => {
  const response = await profileApi.get<
    PaginatedResponse<EmployerProfileResponse> | EmployerProfileResponse[]
  >(`/api/v1/companies/${companyId}/employers?page=${page}&size=${size}`);
  return toArray<EmployerProfileResponse>(response.data);
};

// ============================================================================
// NAMESPACED API OBJECTS
// ============================================================================
//
// The react-query hooks were written against a second, fetch-based client
// (`src/lib/api.ts`) that pointed at env vars which do not exist. These objects
// expose the same surface on top of the axios client so there is exactly one
// API layer, one interceptor and one token.

export const JobseekerProfileApi = {
  create: (data: CreateJobseekerProfileRequest) => createJobseekerProfile(data),
  getMe: () => getMyJobseekerProfile(),
  getById: (profileId: number) => getJobseekerProfileById(profileId),
  updateMe: (data: Partial<CreateJobseekerProfileRequest>) => updateMyJobseekerProfile(data),
  deleteMe: () => deleteMyJobseekerProfile(),
  exists: () => checkJobseekerProfileExists(),
  getCompletion: () => getJobseekerCompletion(),
  getSummary: () => getJobseekerSummary(),
};

export const EmployerProfileApi = {
  create: (data: CreateEmployerProfileRequest) => createEmployerProfile(data),
  getMe: () => getMyEmployerProfile(),
  getById: (employerId: number) => getEmployerProfileById(employerId),
  updateMe: (data: Partial<CreateEmployerProfileRequest>) => updateMyEmployerProfile(data),
  deleteMe: () => deleteMyEmployerProfile(),
  exists: () => checkEmployerProfileExists(),
};

export const SkillsApi = {
  getCatalog: (page = 0, size = 200) => getAllSkills(page, size),
  getSkillById: (skillId: number) => getSkillById(skillId),
  getMySkills: () => getMySkills(),
  addSkill: (data: CreateSkillRequest) => addSkillToProfile(data),
  removeSkill: (skillId: number) => deleteSkill(skillId),
  search: (name: string) => searchSkills(name),
};

export const WorkExperienceApi = {
  getAll: () => getMyWorkExperience(),
  add: (data: CreateWorkExperienceRequest) => addWorkExperience(data),
  update: (experienceId: number, data: Partial<CreateWorkExperienceRequest>) =>
    updateWorkExperience(experienceId, data),
  delete: (experienceId: number) => deleteWorkExperience(experienceId),
};

export const EducationApi = {
  getAll: () => getMyEducation(),
  add: (data: CreateEducationRequest) => addEducation(data),
  update: (educationId: number, data: Partial<CreateEducationRequest>) =>
    updateEducation(educationId, data),
  delete: (educationId: number) => deleteEducation(educationId),
};

export const CompanyApi = {
  // Keeps the Spring Page envelope so callers can read totalPages.
  getAll: ({ page = 0, size = 10 }: { page?: number; size?: number } = {}) =>
    getAllCompaniesPage(page, size),
  getById: (companyId: number) => getCompanyById(companyId),
  create: (data: CreateCompanyRequest) => createCompany(data),
  update: (companyId: number, data: Partial<CreateCompanyRequest>) =>
    updateCompany(companyId, data),
  delete: (companyId: number) => deleteCompany(companyId),
  search: (name: string) => searchCompanies(name),
  getMyCompanies: () => getMyCompanies(),
  getEmployers: (companyId: number, page = 0, size = 50) =>
    getCompanyEmployers(companyId, page, size),
};

export const CompanyReviewApi = {
  getCompanyReviews: (companyId: number, onlyApproved = true) =>
    getCompanyReviews(companyId, onlyApproved),
  submitReview: (companyId: number, data: CreateReviewRequest) =>
    submitCompanyReview(companyId, data),
  getMyReviews: () => getMyReviews(),
  update: (reviewId: number, data: CreateReviewRequest) => updateReview(reviewId, data),
  delete: (reviewId: number) => deleteReview(reviewId),
  approve: (reviewId: number) => approveReview(reviewId),
  reject: (reviewId: number) => rejectReview(reviewId),
};
