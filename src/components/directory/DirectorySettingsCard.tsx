import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Eye, Loader2, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { showToast } from '@/components/Toast';
import { getApiErrorMessage } from '@/lib/apiClient';
import { useCompanies } from '@/hooks/useCompanies';
import { toArray } from '@/lib/pagination';
import {
  getDirectorySettings,
  getMyDirectoryViews,
  updateDirectorySettings,
  type DirectorySettings,
} from '@/lib/services/directoryService';

const MAX_HIDDEN = 10;

/**
 * "Let employers find me": opt in to the candidate directory (off by default), with the
 * consent wording shown and recorded; hide expected salary or hide from named companies;
 * and see which companies unlocked your contact details.
 */
export function DirectorySettingsCard() {
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useQuery({ queryKey: ['directory', 'settings'], queryFn: getDirectorySettings, retry: false });
  const { data: views = [] } = useQuery({ queryKey: ['directory', 'my-views'], queryFn: getMyDirectoryViews, retry: false });
  const [agreeing, setAgreeing] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const save = useMutation({
    mutationFn: updateDirectorySettings,
    onSuccess: (s: DirectorySettings, vars) => {
      queryClient.setQueryData(['directory', 'settings'], s);
      if (vars.optedIn === true) showToast.success('You’re in the candidate directory');
      else if (vars.optedIn === false) showToast.success('You’ve left the candidate directory');
      setAgreeing(false);
      setAgreed(false);
    },
    onError: (e) => showToast.error(getApiErrorMessage(e, 'Could not save')),
  });

  if (isLoading || !settings) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Let employers find you</CardTitle>
          <CardDescription className="mt-1">
            {settings.optedIn
              ? `You’re in the candidate directory${settings.consentAt ? ` since ${format(new Date(settings.consentAt), 'd MMM yyyy')}` : ''}.`
              : 'Off. Turn it on to be found by companies on CareerGrid’s paid plans.'}
          </CardDescription>
        </div>
        <Switch
          checked={settings.optedIn || agreeing}
          aria-label="Let employers find me"
          disabled={save.isPending}
          onCheckedChange={(on) => (on ? setAgreeing(true) : save.mutate({ optedIn: false }))}
        />
      </CardHeader>
      <CardContent className="space-y-5">
        {agreeing && !settings.optedIn && (
          <div className="space-y-3 rounded-md border bg-background p-4">
            <p className="text-sm">{settings.consentText}</p>
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={agreed} onCheckedChange={(c) => setAgreed(c === true)} className="mt-0.5" />
              I agree, and understand I can turn this off at any time.
            </label>
            <div className="flex gap-2">
              <Button
                variant="accent"
                size="sm"
                disabled={!agreed || save.isPending}
                onClick={() => save.mutate({ optedIn: true, consentVersion: settings.currentConsentVersion })}
              >
                {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Join the directory
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { setAgreeing(false); setAgreed(false); }}>Cancel</Button>
            </div>
          </div>
        )}

        {settings.optedIn && (
          <>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="font-medium">Show my expected salary</span>
                <span className="block text-muted-foreground">Your current salary is never shown.</span>
              </span>
              <Switch
                checked={settings.showExpectedSalary}
                disabled={save.isPending}
                onCheckedChange={(on) => save.mutate({ showExpectedSalary: on })}
                aria-label="Show my expected salary"
              />
            </label>
            <HiddenCompanies settings={settings} onChange={(ids) => save.mutate({ hiddenCompanyIds: ids })} busy={save.isPending} />
          </>
        )}

        <div className="space-y-2 border-t pt-4">
          <p className="flex items-center gap-2 text-sm font-medium"><Eye className="h-4 w-4" /> Companies that unlocked your contact details</p>
          {views.length === 0 ? (
            <p className="text-sm text-muted-foreground">None yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {views.map((v) => (
                <li key={v.companyId} className="flex justify-between gap-3">
                  <span>{v.companyName}</span>
                  <span className="text-muted-foreground">{format(new Date(v.unlockedAt), 'd MMM yyyy')}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function HiddenCompanies({ settings, onChange, busy }: { settings: DirectorySettings; onChange: (ids: number[]) => void; busy: boolean }) {
  const { data } = useCompanies(0, 100);
  const companies = toArray(data) as unknown as { companyId: number; companyName: string }[];
  const hiddenIds = settings.hiddenCompanies.map((c) => c.companyId);
  const available = companies.filter((c) => !hiddenIds.includes(c.companyId));

  return (
    <div className="space-y-2">
      <Label htmlFor="hide-company" className="text-sm font-medium">Hide my profile from</Label>
      <p className="text-xs text-muted-foreground">For example your current employer. Up to {MAX_HIDDEN} companies.</p>
      {settings.hiddenCompanies.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {settings.hiddenCompanies.map((c) => (
            <span key={c.companyId} className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs">
              {c.companyName}
              <button
                type="button"
                aria-label={`Stop hiding from ${c.companyName}`}
                disabled={busy}
                onClick={() => onChange(hiddenIds.filter((id) => id !== c.companyId))}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      {hiddenIds.length < MAX_HIDDEN && (
        <Select value="" onValueChange={(v) => onChange([...hiddenIds, Number(v)])} disabled={busy || available.length === 0}>
          <SelectTrigger id="hide-company" className="max-w-sm"><SelectValue placeholder="Choose a company" /></SelectTrigger>
          <SelectContent>
            {available.map((c) => <SelectItem key={c.companyId} value={String(c.companyId)}>{c.companyName}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
