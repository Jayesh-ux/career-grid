import { Bookmark, MapPin, Clock, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocation, useNavigate } from "react-router-dom";
import { useJobs } from "@/context/JobContext";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { useState } from "react";

/**
 * Normalised shape the card renders. Declared once so the "job object" and
 * "individual props" call styles collapse to a single type instead of a union
 * (a union made every optional field inaccessible).
 */
export interface JobCardJob {
  id?: string | number;
  jobId?: number | string;
  title: string;
  company: string;
  location: string;
  type: string;
  experience?: string;
  salary: string | number;
  description: string;
  posted: string;
  urgent?: boolean;
  remote?: boolean;
  companyLogo?: string;
  /** The posting recruiter was accepted into their company by its admin. */
  employerVerified?: boolean | null;
  skills: string[];
  applied?: boolean;
}

interface JobCardProps {
  job?: JobCardJob;
  // Alternative props for public jobs
  jobId?: string | number;
  title?: string;
  company?: string;
  location?: string;
  type?: string;
  salary?: string | number;
  description?: string;
  posted?: string;
  skills?: string[];
  remote?: boolean;
  isPublic?: boolean;
}

export default function JobCard(props: JobCardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { token, user } = useAuth();
  const isEmployer = user?.userType === "EMPLOYER";
  const { saveJob, unsaveJob, savedJobs } = useJobs();
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);

  // Support both job object and individual props
  const job: JobCardJob = props.job || {
    jobId: props.jobId,
    title: props.title || '',
    company: props.company || '',
    location: props.location || '',
    type: props.type || '',
    salary: props.salary || 'Not specified',
    description: props.description || '',
    posted: props.posted || 'Recently',
    skills: props.skills || [],
    remote: props.remote,
  };

  const jobId = Number(job.jobId ?? job.id ?? 0);
  // Saved state comes from the context; a local flag started as "not saved" on every
  // mount, so saved jobs showed an empty heart and re-saving them failed.
  const saved = savedJobs.some((entry) => entry.jobId === jobId);
  const isPublicJob = props.isPublic || !token;

  const handleSaveJob = async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!token) {
      toast.error("Please login to save jobs");
      navigate('/auth', { state: { from: location } });
      return;
    }

    try {
      setSaving(true);
      if (saved) {
        await unsaveJob(jobId);
        toast.success("Job removed from saved");
      } else {
        await saveJob(jobId);
        toast.success("Job saved successfully");
      }
    } catch (error) {
      toast.error("Failed to save job");
    } finally {
      setSaving(false);
    }
  };

  const handleViewDetails = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/job/${jobId}`);
  };

  const handleApply = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!token) {
      toast.error("Please login to apply");
      // Come back to the job with the apply dialog open.
      navigate('/auth', { state: { from: { pathname: `/job/${jobId}`, search: '?apply=true' } } });
      return;
    }
    
    setApplying(true);
    navigate(`/job/${jobId}?apply=true`);
  };

  return (
    <article
      className="group relative flex h-full flex-col rounded-lg border border-border bg-card p-5 sm:p-6 transition-colors hover:border-foreground/60 cursor-pointer"
      onClick={() => navigate(`/job/${jobId}`)}
    >
      <div className="flex items-start justify-between gap-4">
        <p className="eyebrow flex min-w-0 items-center gap-1.5">
          <span className="truncate">{job.company}</span>
          {job.employerVerified && (
            /* The company administrator confirmed this recruiter works there. */
            <span title={`Recruiter confirmed by ${job.company}`} aria-label="Verified recruiter" className="inline-flex">
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-success" />
            </span>
          )}
        </p>
        <div className="-mr-2 -mt-2 flex items-center gap-1">
          {job.urgent && <Badge variant="accent">Urgent</Badge>}
          {!isEmployer && (
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={handleSaveJob}
              disabled={saving}
              aria-label={saved ? "Remove from saved jobs" : "Save job"}
              title={saved ? "Remove from saved jobs" : "Save job"}
            >
              <Bookmark className={`h-4 w-4 ${saved ? "fill-primary text-primary" : ""}`} />
            </Button>
          )}
        </div>
      </div>

      <h3 className="mt-2 text-2xl leading-snug">
        <span className="link-draw">{job.title}</span>
      </h3>

      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{job.location}</span>
        {job.remote && <><span aria-hidden="true">·</span><span>Remote</span></>}
        {job.type && <><span aria-hidden="true">·</span><span>{job.type}</span></>}
        {job.experience && <><span aria-hidden="true">·</span><span>{job.experience}</span></>}
      </p>

      {job.description && (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground line-clamp-2">{job.description}</p>
      )}

      {job.skills.length > 0 && (
        <p className="mt-4 text-sm">
          {job.skills.slice(0, 4).join(" / ")}
          {job.skills.length > 4 && <span className="text-muted-foreground"> +{job.skills.length - 4}</span>}
        </p>
      )}

      <div className="mt-auto pt-5">
        <div className="flex items-end justify-between gap-4 border-t border-border pt-4">
          <div>
            <p className="figure text-[0.95rem] text-foreground">{job.salary}</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {job.posted}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={handleViewDetails} className="hidden sm:inline-flex">
              Details
            </Button>
            {!isEmployer && (
              <Button size="sm" onClick={handleApply} disabled={job.applied}>
                {job.applied ? "Applied" : "Apply"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
