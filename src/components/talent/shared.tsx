import { useRef } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatBytes } from '@/lib/services/talentService';

const RESUME_TYPES = '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** What the company confirms before adding people (India's DPDP Act: the company needs their permission). */
export function ConsentNote({ single = false }: { single?: boolean }) {
  return (
    <span className="leading-relaxed">
      {single ? 'This person agreed' : 'Everyone in this upload agreed'} to share their details with my company for hiring.
      <span className="block text-xs text-muted-foreground mt-1">
        If we have an email address, CareerGrid tells them once that you added them, with a link to remove themselves.
      </span>
    </span>
  );
}

/** A file picker styled as a ruled drop line. */
export function FilePicker({
  label,
  hint,
  accept,
  file,
  onChange,
  maxBytes,
}: {
  label: string;
  hint: string;
  accept: string;
  file: File | null;
  onChange: (f: File | null) => void;
  maxBytes: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const tooBig = !!file && file.size > maxBytes;
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div
        className={`flex items-center gap-3 rounded-md border border-dashed p-3 ${tooBig ? 'border-destructive' : 'border-foreground/30'} bg-card`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) onChange(f);
        }}
      >
        <FileText className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1 text-sm">
          {file ? (
            <>
              <p className="truncate">{file.name}</p>
              <p className={`text-xs ${tooBig ? 'text-destructive' : 'text-muted-foreground'}`}>
                {formatBytes(file.size)}
                {tooBig ? ` · larger than ${formatBytes(maxBytes)}` : ''}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">{hint}</p>
          )}
        </div>
        {file ? (
          <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${label}`} onClick={() => onChange(null)}>
            <X className="h-4 w-4" />
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
            <Upload className="h-4 w-4" /> Choose
          </Button>
        )}
        <input
          ref={input}
          type="file"
          accept={accept}
          className="sr-only"
          aria-label={label}
          onChange={(e) => {
            onChange(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}

export function ResumePicker({ file, onChange }: { file: File | null; onChange: (f: File | null) => void }) {
  return (
    <FilePicker
      label="Resume"
      hint="PDF, DOC or DOCX, up to 5 MB. Drop it here or choose a file."
      accept={RESUME_TYPES}
      file={file}
      onChange={onChange}
      maxBytes={5 * 1024 * 1024}
    />
  );
}

export const RESUME_ACCEPT = RESUME_TYPES;
