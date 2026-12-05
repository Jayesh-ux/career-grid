/**
 * Candidate match score, computed by job-service (MatchScoringService). It's explainable:
 * every part says why it scored what it did. It only helps sort; it never hides anyone.
 */

export interface MatchPart {
  key: 'required' | 'preferred' | 'experience' | 'location' | 'salary' | 'title' | string;
  label: string;
  points: number;
  max: number;
  /** False when data was missing on one side; the part is left out of the score. */
  known: boolean;
  note: string | null;
}

export interface MatchResult {
  /** 0–100 over the known parts; null when nothing could be compared. */
  score: number | null;
  parts: MatchPart[];
  matchedSkills: string[];
  missingRequired: string[];
  missingPreferred: string[];
  /** An imported talent-pool record, scored on its title only. */
  limited: boolean;
  summary: string | null;
}

export type MatchSort = 'match' | 'newest';

/** Words for a score band, so the number isn't the only signal. */
export function matchBand(score: number | null | undefined): 'strong' | 'fair' | 'weak' | 'unknown' {
  if (score == null) return 'unknown';
  if (score >= 75) return 'strong';
  if (score >= 50) return 'fair';
  return 'weak';
}
