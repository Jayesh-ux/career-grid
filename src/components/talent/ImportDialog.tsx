import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { toArray } from '@/lib/pagination';
import { getMyJobs, type JobResponse } from '@/lib/services/jobService';
import {
  downloadImportReport,
  downloadImportTemplate,
  getTalentImport,
  startTalentImport,
  type ImportRow,
} from '@/lib/services/talentService';
import { ConsentNote, FilePicker } from './shared';

const OUTCOME_LABEL: Record<ImportRow['outcome'], string> = { ADDED: 'Added', UPDATED: 'Updated', FAILED: 'Not imported' };

/**
 * Bulk import: a spreadsheet of candidates plus an optional ZIP of their resumes,
 * optionally straight into one job's Sourced pipeline. Processing runs on the server;
 * this polls until it's done and then shows per-row results.
 */
export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [manifest, setManifest] = useState<File | null>(null);
  const [zip, setZip] = useState<File | null>(null);
  const [jobId, setJobId] = useState('none');
  const [consent, setConsent] = useState(false);
  const [batchId, setBatchId] = useState<number | null>(null);

  const { data: jobsPage } = useQuery({ queryKey: ['my-jobs', 'import'], queryFn: () => getMyJobs(0, 100), enabled: open });
  const jobs = toArray<JobResponse>(jobsPage).filter((j) => j.jobStatus !== 'CLOSED');

  const start = useMutation({
    mutationFn: () => startTalentImport(manifest!, zip, jobId === 'none' ? undefined : Number(jobId), consent),
    onSuccess: (batch) => setBatchId(batch.id),
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not start the import')),
  });

  const { data: progress } = useQuery({
    queryKey: ['talent', 'import', batchId],
    queryFn: () => getTalentImport(batchId!),
    enabled: batchId != null,
    refetchInterval: (q) => {
      const s = q.state.data?.batch.status;
      return s === 'DONE' || s === 'FAILED' ? false : 1000;
    },
  });
  const batch = progress?.batch;
  const finished = batch && (batch.status === 'DONE' || batch.status === 'FAILED');
  useEffect(() => {
    if (finished) {
      queryClient.invalidateQueries({ queryKey: ['talent', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['talent', 'summary'] });
      queryClient.invalidateQueries({ queryKey: ['talent', 'imports'] });
    }
  }, [finished, queryClient]);

  const reset = () => {
    setManifest(null);
    setZip(null);
    setJobId('none');
    setConsent(false);
    setBatchId(null);
  };
  const close = (o: boolean) => {
    if (!o && batch && !finished) {
      showToast.info('The import keeps running. Check back on the talent page.');
    }
    if (!o) reset();
    onOpenChange(o);
  };

  const tooBig = (manifest?.size ?? 0) > 2 * 1024 * 1024 || (zip?.size ?? 0) > 100 * 1024 * 1024;
  const done = batch ? batch.added + batch.updated + batch.failed : 0;
  const problemRows = progress?.rows.filter((r) => r.outcome === 'FAILED' || r.message) ?? [];

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Import candidates</DialogTitle>
          <DialogDescription>
            Up to 1,000 people at a time. People already in your pool are updated, not duplicated.
          </DialogDescription>
        </DialogHeader>

        {!batchId ? (
          <div className="space-y-5">
            <ol className="space-y-5">
              <li className="space-y-2">
                <p className="eyebrow">01 / The spreadsheet</p>
                <p className="text-sm text-muted-foreground">
                  One row per person with <span className="text-foreground">full_name</span> and{' '}
                  <span className="text-foreground">mobile</span>; email, resume_file, current_title, location, notes and job_id are optional.{' '}
                  <button type="button" className="font-medium text-foreground link-draw" onClick={() => downloadImportTemplate().catch(() => showToast.error('Could not download the template'))}>
                    Download the template
                  </button>
                  .
                </p>
                <FilePicker
                  label="Candidates (.csv or .xlsx)"
                  hint="Drop the sheet here or choose a file. Up to 2 MB."
                  accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  file={manifest}
                  onChange={setManifest}
                  maxBytes={2 * 1024 * 1024}
                />
              </li>
              <li className="space-y-2">
                <p className="eyebrow">02 / Resumes (optional)</p>
                <p className="text-sm text-muted-foreground">
                  A ZIP of PDF, DOC or DOCX files. Each row's resume_file is matched to a file name in the ZIP.
                </p>
                <FilePicker
                  label="Resumes (.zip)"
                  hint="Drop the ZIP here or choose a file. Up to 100 MB, 5 MB per resume."
                  accept=".zip,application/zip"
                  file={zip}
                  onChange={setZip}
                  maxBytes={100 * 1024 * 1024}
                />
              </li>
              <li className="space-y-2">
                <p className="eyebrow">03 / Job (optional)</p>
                <Label htmlFor="import-job" className="sr-only">Job</Label>
                <Select value={jobId} onValueChange={setJobId}>
                  <SelectTrigger id="import-job" aria-label="Job">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Just the talent pool</SelectItem>
                    {jobs.map((j) => (
                      <SelectItem key={j.jobId} value={String(j.jobId)}>Also add to “{j.jobTitle}”</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">They'll appear under the job's Sourced tab.</p>
              </li>
            </ol>

            <label className="flex items-start gap-3 rounded-md border border-border bg-background/60 p-3 text-sm">
              <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
              <ConsentNote />
            </label>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => close(false)}>Cancel</Button>
              <Button onClick={() => start.mutate()} disabled={!manifest || !consent || tooBig || start.isPending}>
                {start.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {start.isPending ? 'Uploading…' : 'Start import'}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-5" aria-live="polite">
            {!finished ? (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" /> Importing {batch?.manifestName ?? 'your sheet'}…
                </p>
                <Progress value={batch && batch.total ? (done / batch.total) * 100 : 5} />
                <p className="figure text-xs text-muted-foreground">{done} of {batch?.total ?? '…'} rows</p>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-3">
                  {batch!.status === 'DONE' && batch!.failed === 0 ? (
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-6 w-6 shrink-0 text-warning" aria-hidden="true" />
                  )}
                  <div>
                    <p className="font-display text-2xl">{batch!.status === 'FAILED' ? 'The import stopped' : 'Import finished'}</p>
                    {batch!.message && <p className="mt-1 text-sm text-muted-foreground">{batch!.message}</p>}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-lg border border-border bg-border">
                  {[
                    ['Added', batch!.added],
                    ['Updated', batch!.updated],
                    ['Not imported', batch!.failed],
                    ['With warnings', batch!.warnings],
                  ].map(([label, value]) => (
                    <div key={label as string} className="bg-card p-4">
                      <p className="eyebrow">{label}</p>
                      <p className="mt-2 font-display text-3xl">{value}</p>
                    </div>
                  ))}
                </div>
                {problemRows.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="eyebrow">Rows to check</p>
                      <Button variant="outline" size="sm" onClick={() => downloadImportReport(batch!.id).catch(() => showToast.error('Could not download the report'))}>
                        <Download className="h-4 w-4" /> Report (.csv)
                      </Button>
                    </div>
                    <ul className="max-h-64 overflow-y-auto divide-y divide-border rounded-md border border-border bg-card text-sm">
                      {problemRows.slice(0, 200).map((r) => (
                        <li key={r.rowNumber} className="flex gap-3 px-3 py-2">
                          <span className="figure w-12 shrink-0 text-xs text-muted-foreground">Row {r.rowNumber}</span>
                          <span className="min-w-0">
                            <span className="font-medium">{r.fullName || 'Unnamed'}</span>
                            <span className={`ml-2 text-xs ${r.outcome === 'FAILED' ? 'text-destructive' : 'text-warning'}`}>{OUTCOME_LABEL[r.outcome]}</span>
                            <span className="block text-muted-foreground">{r.message}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <DialogFooter>
                  <Button variant="ghost" onClick={reset}>Import another file</Button>
                  <Button onClick={() => close(false)}>Done</Button>
                </DialogFooter>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
