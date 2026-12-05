/**
 * Display labels for backend enum values. `humanizeEnum` turns FULL_TIME into
 * "Full Time", but it reads badly for some values ("Month 1", "Size 51 200"),
 * so those get explicit labels here.
 */

import { humanizeEnum } from '@/lib/jobDisplay';

export const NOTICE_PERIOD_LABELS: Record<string, string> = {
  IMMEDIATE: 'Immediate',
  DAYS_15: '15 days',
  MONTH_1: '1 month',
  MONTH_2: '2 months',
  MONTH_3: '3 months',
};

export const EMPLOYER_SIZE_LABELS: Record<string, string> = {
  SIZE_1_10: '1–10 employees',
  SIZE_11_50: '11–50 employees',
  SIZE_51_200: '51–200 employees',
  SIZE_201_500: '201–500 employees',
  SIZE_500_PLUS: '500+ employees',
};

export const COMPANY_SIZE_LABELS: Record<string, string> = {
  STARTUP: 'Startup (1–10)',
  SMALL: 'Small (11–50)',
  MEDIUM: 'Medium (51–200)',
  LARGE: 'Large (201–500)',
  ENTERPRISE: 'Enterprise (500+)',
};

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
  FREELANCE: 'Freelance',
};

const ALL: Record<string, string> = {
  ...NOTICE_PERIOD_LABELS,
  ...EMPLOYER_SIZE_LABELS,
  ...COMPANY_SIZE_LABELS,
  ...EMPLOYMENT_TYPE_LABELS,
};

/** The friendly label for any enum value, falling back to Title Case. */
export const label = (value?: string | null): string => (value ? ALL[value] ?? humanizeEnum(value) : '');

/** 8.7 -> "8.7 CGPA", 85 -> "85%": values above 10 can only be percentages. */
export const formatScore = (value?: number | null): string => {
  if (value == null || Number.isNaN(Number(value))) return '';
  const n = Number(value);
  return n > 10 ? `${Number(n.toFixed(2))}%` : `${Number(n.toFixed(2))} CGPA`;
};

/** Months of experience as "4 yrs 2 mos"; 0 is a fresher, not "not specified". */
export const formatExperienceMonths = (months?: number | null): string => {
  if (months == null) return '';
  if (months === 0) return 'Fresher';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && `${years} yr${years === 1 ? '' : 's'}`, rest && `${rest} mo${rest === 1 ? '' : 's'}`]
    .filter(Boolean)
    .join(' ');
};

/** Safe date formatting: empty or unparsable input gives '' instead of "Invalid Date" / "Jan 1970". */
export const formatMonthYear = (value?: string | null): string => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};
