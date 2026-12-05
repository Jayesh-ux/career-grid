import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Mail } from 'lucide-react';

export default function OtpModal({ open, onClose, onSubmit, onResend, title = 'Enter OTP', email }: {
  open: boolean;
  onClose: () => void;
  onSubmit: (otp: string) => Promise<void> | void;
  onResend?: () => Promise<void> | void;
  title?: string;
  /** Address the code was emailed to, shown so the user knows where to look. */
  email?: string;
}) {
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Reset only when the dialog opens. (This used to share an effect with the countdown,
  // so starting the cooldown immediately reset it to 0 and cleared the typed code.)
  useEffect(() => {
    if (open) {
      setOtp('');
      setCooldown(0);
    }
  }, [open]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) return;
    setLoading(true);
    try {
      await onSubmit(otp);
      setOtp('');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!onResend || cooldown > 0) return;
    try {
      await onResend();
      setCooldown(60);
    } catch {
      // The caller has already shown the error; leave Resend enabled to retry.
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !loading && onClose()}>
      {/* X and Esc close it; a stray click outside doesn't, so a half-typed code isn't lost. */}
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription className="flex items-start gap-2 pt-1 text-left">
            <Mail className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              We've emailed a 6-digit verification code to{' '}
              {email ? <span className="font-medium text-foreground break-all">{email}</span> : 'your email address'}.
              It expires in 5 minutes. If you can't find it, check your spam folder.
            </span>
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 text-center">
          <div className="flex justify-center">
            <InputOTP maxLength={6} value={otp} onChange={setOtp}>
              <InputOTPGroup>
                <InputOTPSlot index={0} />
                <InputOTPSlot index={1} />
                <InputOTPSlot index={2} />
                <InputOTPSlot index={3} />
                <InputOTPSlot index={4} />
                <InputOTPSlot index={5} />
              </InputOTPGroup>
            </InputOTP>
          </div>
          <div className="flex items-center justify-center gap-2">
            <Button type="submit" disabled={loading || otp.length < 6}>{loading ? 'Verifying...' : 'Verify'}</Button>
            {onResend && (
              <Button type="button" variant="secondary" disabled={cooldown>0} onClick={handleResend}>
                {cooldown > 0
                  ? `Resend in ${Math.floor(cooldown / 60)}:${String(cooldown % 60).padStart(2, '0')}`
                  : 'Resend code'}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
