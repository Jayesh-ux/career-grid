import { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { showToast } from '@/components/Toast';
import { forgotPassword, verifyResetOtp, resetPassword } from '@/lib/services/userService';
import { Mail, KeyRound, Lock, Loader2, CheckCircle, ArrowLeft } from 'lucide-react';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  /** Pre-fills the email, e.g. whatever was typed into the sign-in form. */
  initialEmail?: string;
}

type Step = 'email' | 'otp' | 'newPassword' | 'success';

export function ForgotPasswordModal({ isOpen, onClose, onSuccess, initialEmail = '' }: ForgotPasswordModalProps) {
  const [step, setStep] = useState<Step>('email');
  const [isLoading, setIsLoading] = useState(false);

  // Form data
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const successTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (isOpen) setEmail((current) => current || initialEmail);
  }, [isOpen, initialEmail]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Don't fire the success callback after the user has already closed the dialog.
  useEffect(() => () => clearTimeout(successTimer.current), []);

  // Reset state when modal closes
  const handleClose = () => {
    clearTimeout(successTimer.current);
    setStep('email');
    setEmail('');
    setOtp('');
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
    onClose();
  };

  // Step 1: Request OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      showToast.error('Please enter a valid email address');
      return;
    }

    setIsLoading(true);
    try {
      const response = await forgotPassword({ email });

      // In dev mode the server skips the OTP and hands back the reset token.
      if (!response.otpRequired && response.resetToken) {
        setResetToken(response.resetToken);
        showToast.success(response.message);
        setStep('newPassword');
        return;
      }

      showToast.success(response.message || `OTP sent to ${email}`);
      setStep('otp');
      setCooldown(60);
    } catch (error: any) {
      showToast.error(error.response?.data?.message || 'Failed to send OTP');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: Verify OTP and get reset token
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (otp.length !== 6) {
      showToast.error('Please enter a valid 6-digit OTP');
      return;
    }

    setIsLoading(true);
    try {
      const response = await verifyResetOtp({ email, otp });
      setResetToken(response.resetToken);
      showToast.success(response.message || 'OTP verified successfully');
      setStep('newPassword');
    } catch (error: any) {
      showToast.error(error.response?.data?.message || 'Invalid or expired OTP');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3: Set new password
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      showToast.error('Password must be at least 8 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast.error('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      await resetPassword({ resetToken, newPassword });
      setStep('success');
      successTimer.current = setTimeout(() => {
        onSuccess();
        handleClose();
      }, 1500);
    } catch (error: any) {
      showToast.error(error.response?.data?.message || 'Failed to reset password');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isLoading) return;
    setIsLoading(true);
    try {
      const response = await forgotPassword({ email });
      showToast.success(response.message || `New code sent to ${email}`);
      setOtp('');
      setCooldown(60);
    } catch (error: any) {
      showToast.error(error.response?.data?.message || 'Could not send a new code');
    } finally {
      setIsLoading(false);
    }
  };

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center gap-2 mb-6">
      {['email', 'otp', 'newPassword'].map((s, index) => (
        <div key={s} className="flex items-center">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
              step === s
                ? 'bg-primary text-primary-foreground'
                : ['email', 'otp', 'newPassword'].indexOf(step) > index
                ? 'bg-success text-success-foreground'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {['email', 'otp', 'newPassword'].indexOf(step) > index ? (
              <CheckCircle className="h-4 w-4" />
            ) : (
              index + 1
            )}
          </div>
          {index < 2 && (
            <div
              className={`w-8 h-0.5 ${
                ['email', 'otp', 'newPassword'].indexOf(step) > index
                  ? 'bg-success'
                  : 'bg-muted'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === 'email' && 'Reset Password'}
            {step === 'otp' && 'Verify OTP'}
            {step === 'newPassword' && 'Set New Password'}
            {step === 'success' && 'Password Reset!'}
          </DialogTitle>
          <DialogDescription>
            {step === 'email' && "Enter your registered email address and we'll email you a verification code"}
            {step === 'otp' && `Enter the 6-digit code we emailed to ${email}. Check your spam folder if you can't find it.`}
            {step === 'newPassword' && 'Create a new secure password for your account'}
            {step === 'success' && 'Your password has been reset successfully'}
          </DialogDescription>
        </DialogHeader>

        {step !== 'success' && renderStepIndicator()}

        {/* Step 1: Email Input */}
        {step === 'email' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reset-email">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="reset-email"
                  type="email"
                  placeholder="you@example.com"
                  className="pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending OTP...
                </>
              ) : (
                'Send OTP'
              )}
            </Button>
          </form>
        )}

        {/* Step 2: OTP Input */}
        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reset-otp">Enter OTP</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="reset-otp"
                  type="text"
                  placeholder="123456"
                  className="pl-10 text-center text-lg tracking-widest"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  disabled={isLoading}
                />
              </div>
              <p className="text-xs text-muted-foreground text-center">
                The code expires in 5 minutes.{' '}
                <button
                  type="button"
                  className="underline disabled:no-underline disabled:opacity-60"
                  onClick={handleResend}
                  disabled={cooldown > 0 || isLoading}
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep('email')}
                disabled={isLoading}
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back
              </Button>
              <Button type="submit" className="flex-1" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  'Verify OTP'
                )}
              </Button>
            </div>
          </form>
        )}

        {/* Step 3: New Password */}
        {step === 'newPassword' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="new-password"
                  type="password"
                  placeholder="••••••••"
                  className="pl-10"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <p className="text-xs text-muted-foreground">Minimum 8 characters</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-new-password">Confirm New Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="confirm-new-password"
                  type="password"
                  placeholder="••••••••"
                  className="pl-10"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Resetting...
                </>
              ) : (
                'Reset Password'
              )}
            </Button>
          </form>
        )}

        {/* Success State */}
        {step === 'success' && (
          <div className="flex flex-col items-center py-6">
            <div className="w-16 h-16 rounded-full bg-success/15 flex items-center justify-center mb-4">
              <CheckCircle className="h-8 w-8 text-success" />
            </div>
            <p className="text-center text-muted-foreground">
              You can now sign in with your new password.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
