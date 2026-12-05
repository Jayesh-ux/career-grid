import type { JobCardJob } from '@/components/JobCard';
import type { JobResponse } from '@/lib/services/jobService';

/**
 * Adapts a backend `JobResponse` into the shape `JobCard` renders.
 *
 * Every list that shows jobs goes through here, so salary formatting and
 * "posted N days ago" phrasing stay consistent across the home page,
 * /find-jobs and job detail.
 */

export const formatSalaryRange = (min?: number | null, max?: number | null): string => {
  const format = (value: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
      notation: value >= 100000 ? 'compact' : 'standard',
    }).format(value);

  if (min && max) return `${format(min)} - ${format(max)}`;
  if (min) return `From ${format(min)}`;
  if (max) return `Up to ${format(max)}`;
  return 'Not disclosed';
};

export const formatPostedAt = (postedAt?: string | null): string => {
  if (!postedAt) return 'Recently';

  const posted = new Date(postedAt);
  if (Number.isNaN(posted.getTime())) return 'Recently';

  const days = Math.floor((Date.now() - posted.getTime()) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} week${days < 14 ? '' : 's'} ago`;
  return posted.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatExperience = (min?: number | null, max?: number | null): string => {
  if (min == null && max == null) return '';
  if (min != null && max != null) return `${min}-${max} yrs`;
  if (min != null) return `${min}+ yrs`;
  return `Up to ${max} yrs`;
};

/** Turns an employment type like FULL_TIME into "Full Time". */
export const humanizeEnum = (value?: string | null): string => {
  if (!value) return '';
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

export const toJobCardJob = (job: JobResponse): JobCardJob => ({
  jobId: job.jobId,
  title: job.jobTitle,
  company: job.companyName || 'Confidential',
  employerVerified: job.employerVerified ?? null,
  location: job.jobLocation,
  type: humanizeEnum(job.employmentType),
  experience: formatExperience(job.minExperienceYears, job.maxExperienceYears),
  salary: formatSalaryRange(job.minSalary, job.maxSalary),
  description: job.jobDescription,
  posted: formatPostedAt(job.postedAt),
  remote: job.isRemote,
  skills: (job.skills ?? [])
    .map((skill) => skill.skillName)
    .filter((name): name is string => !!name),
});
