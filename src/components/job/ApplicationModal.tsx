import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useJobs } from '@/context/JobContext';
import { useAuth } from '@/context/AuthContext';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';

interface ApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  job: { jobId: number; title: string } | null;
  onApplied?: () => void;
}

/**
 * Submits a real application to POST /api/v1/jobs/{jobId}/apply.
 *
 * The previous version hardcoded `const user = null`, so it always took the
 * "sign-in required" branch, and its submit path was a setTimeout standing in
 * for the API call.
 */
export default function ApplicationModal({
  isOpen,
  onClose,
  job,
  onApplied,
}: ApplicationModalProps) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { applyToJob } = useJobs();

  const [coverLetter, setCoverLetter] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!job) return;

    if (!isAuthenticated) {
      showToast.error('Please sign in to apply for this role.');
      navigate('/auth');
      return;
    }

    setSubmitting(true);
    try {
      await applyToJob(job.jobId, { coverLetter });
      showToast.success(`Your application for ${job.title} has been submitted.`);
      setCoverLetter('');
      onApplied?.();
      onClose();
    } catch (error) {
      showToast.error(getApiErrorMessage(error, 'Could not submit your application'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Apply for {job?.title}</DialogTitle>
          <DialogDescription>
            The employer sees your CareerGrid profile (experience, education and skills) with this
            application. Add a short note if you would like to.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="cover-letter">Cover letter (optional)</Label>
          <Textarea
            id="cover-letter"
            rows={8}
            maxLength={2000}
            placeholder="Why are you a good fit for this role?"
            value={coverLetter}
            onChange={(event) => setCoverLetter(event.target.value)}
            disabled={submitting}
          />
          <p className="text-xs text-muted-foreground text-right">
            {coverLetter.length}/2000
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit application
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
