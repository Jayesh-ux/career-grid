import { useEffect, useState } from 'react';
import { getInviteInfo, type InviteInfo } from '@/lib/services/talentService';
import { getCompanyInvite, type CompanyInvite } from '@/lib/services/companyInviteService';
import { useNavigate, useLocation, Navigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Logo } from '@/components/brand/Logo';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import  OtpModal  from '@/components/auth/OtpModal';
import { ForgotPasswordModal } from '@/components/auth/ForgotPasswordModal';
import { showToast } from '@/components/Toast';
import { Briefcase, User, Mail, Lock, Phone, Loader2, ArrowLeft } from 'lucide-react';

type UserType = 'JOBSEEKER' | 'EMPLOYER';

interface LocationState {
  from?: { pathname: string; search?: string };
}

export default function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { initiateLogin, initiateRegister, verifyOtp, resendOtp, isLoading, isAuthenticated } = useAuth();

  // Form states
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(
    searchParams.get('tab') === 'register' ? 'register' : 'login'
  );

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [registerPhone, setRegisterPhone] = useState('');
  const [registerUserType, setRegisterUserType] = useState<UserType>('JOBSEEKER');

  // Arriving from a talent-pool invite: pre-fill the name and the invited email, as a jobseeker.
  const inviteToken = searchParams.get('invite');
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  useEffect(() => {
    if (!inviteToken) return;
    getInviteInfo(inviteToken)
      .then((info) => {
        setInvite(info);
        setRegisterName((n) => n || info.fullName || '');
        setRegisterEmail((e) => e || info.email);
        setLoginEmail((e) => e || info.email);
        setRegisterUserType('JOBSEEKER');
      })
      .catch(() => setInvite(null));
  }, [inviteToken]);

  // Arriving from a company administrator invite: pre-fill as an employer.
  const companyInviteToken = searchParams.get('companyInvite');
  const [companyInvite, setCompanyInvite] = useState<CompanyInvite | null>(null);
  useEffect(() => {
    if (!companyInviteToken) return;
    getCompanyInvite(companyInviteToken)
      .then((info) => {
        setCompanyInvite(info);
        setRegisterName((n) => n || info.adminName || '');
        setRegisterEmail((e) => e || info.email);
        setLoginEmail((e) => e || info.email);
        setRegisterUserType('EMPLOYER');
      })
      .catch(() => setCompanyInvite(null));
  }, [companyInviteToken]);

  const [showPassword, setShowPassword] = useState(false);
  const passwordType = showPassword ? 'text' : 'password';
  const showPasswordToggle = (
    <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
      <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
      Show password
    </label>
  );

  // OTP Modal states
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');
  const [otpPurpose, setOtpPurpose] = useState<'login' | 'registration'>('login');

  // Forgot Password Modal
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  // Get redirect path
  // Where to go after signing in: the page that sent the user here (with its query,
  // e.g. /job/5?apply=true), otherwise the dashboard.
  const fromState = (location.state as LocationState)?.from;
  const from = fromState?.pathname ? `${fromState.pathname}${fromState.search ?? ''}` : '/dashboard';

  // Handle successful authentication
  const handleAuthSuccess = () => {
    setShowOtpModal(false);
    navigate(from, { replace: true });
  };

  // Login handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!loginEmail || !loginPassword) {
      showToast.error('Please fill in all fields');
      return;
    }

    try {
      const result = await initiateLogin(loginEmail, loginPassword);

      // The server may skip the OTP entirely (dev mode) — then we are already in.
      if (!result.otpRequired) {
        handleAuthSuccess();
        return;
      }

      setOtpEmail(result.email);
      setOtpPurpose('login');
      setShowOtpModal(true);
    } catch {
      // AuthContext has already surfaced the error.
    }
  };

  // Register handler
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!registerName || !registerEmail || !registerPassword || !registerPhone) {
      showToast.error('Please fill in all fields');
      return;
    }

    if (registerPassword !== registerConfirmPassword) {
      showToast.error('Passwords do not match');
      return;
    }

    if (registerPassword.length < 8) {
      showToast.error('Password must be at least 8 characters');
      return;
    }

    // Validate Indian phone number (10 digits)
    const phoneRegex = /^[6-9]\d{9}$/;
    if (!phoneRegex.test(registerPhone)) {
      showToast.error('Please enter a valid 10-digit Indian mobile number');
      return;
    }

    try {
      const result = await initiateRegister({
        name: registerName,
        email: registerEmail,
        password: registerPassword,
        phone: registerPhone,
        userType: registerUserType,
      });

      if (!result.otpRequired) {
        handleAuthSuccess();
        return;
      }

      setOtpEmail(result.email);
      setOtpPurpose('registration');
      setShowOtpModal(true);
    } catch {
      // AuthContext has already surfaced the error.
    }
  };

  // OTP verification handler
  const handleVerifyOtp = async (otp: string) => {
    try {
      await verifyOtp(otpEmail, otp, otpPurpose);
      handleAuthSuccess();
    } catch (error: any) {
      throw error; // Re-throw to let OtpModal handle the error display
    }
  };

  // Already signed in (e.g. opened /auth from a bookmark): no need for the forms.
  if (isAuthenticated && !showOtpModal) {
    return <Navigate to={from} replace />;
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Ink panel: brand and a line of copy. Hidden on small screens. */}
      <aside className="relative hidden lg:flex flex-col justify-between bg-foreground text-background p-12 xl:p-16">
        <Link to="/" aria-label="CareerGrid home" className="text-background">
          <Logo className="text-background" />
        </Link>
        <div>
          <p className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-background/60 mb-6">
            {activeTab === 'login' ? 'Welcome back' : 'Join CareerGrid'}
          </p>
          <p className="font-display text-5xl xl:text-6xl leading-[1.05]">
            {activeTab === 'login' ? (
              <>Pick up <span className="italic text-[#F08A6E]">where</span> you left off.</>
            ) : (
              <>Your next chapter <span className="italic text-[#F08A6E]">starts</span> here.</>
            )}
          </p>
        </div>
        <p className="text-sm text-background/60 max-w-sm">
          Jobseekers search and apply free. Employers post up to three jobs free, then hire as a team on a company plan.
        </p>
      </aside>

      <div className="flex flex-col px-4 py-8 sm:px-8 lg:px-16">
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back to CareerGrid
        </Link>
        <Logo className="lg:hidden" />
      </div>
      <div className="w-full max-w-md mx-auto my-auto py-10">
        <div className="mb-8">
          <h1 className="text-4xl sm:text-5xl">{activeTab === 'login' ? 'Sign in' : 'Create an account'}</h1>
          <p className="mt-2 text-muted-foreground">
            {activeTab === 'login'
              ? 'Use the email and password you registered with.'
              : 'It takes a minute. Tell us whether you’re looking or hiring.'}
          </p>
          {companyInvite && (
            <p className="mt-4 rounded-md border border-border bg-card px-4 py-3 text-sm">
              CareerGrid set up <span className="font-medium">{companyInvite.companyName}</span> with{' '}
              <span className="font-medium">{companyInvite.email}</span> as its administrator. Use this email address to accept.
            </p>
          )}
          {invite && (
            <p className="mt-4 rounded-md border border-border bg-card px-4 py-3 text-sm">
              <span className="font-medium">{invite.companyName}</span> invited <span className="font-medium">{invite.email}</span>.
              Use this email address so we can link their record to your account once it's confirmed.
            </p>
          )}
        </div>
        <div>
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'login' | 'register')}>
            <TabsList className="w-full mb-8">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
            </TabsList>

            {/* LOGIN TAB */}
            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="you@example.com"
                      className="pl-10"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="login-password"
                      type={passwordType}
                      placeholder="••••••••"
                      className="pl-10"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  {showPasswordToggle}
                  <Button
                    type="button"
                    variant="link"
                    className="px-0 text-sm"
                    onClick={() => setShowForgotPassword(true)}
                  >
                    Forgot password?
                  </Button>
                </div>

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    'Sign In'
                  )}
                </Button>
                <p className="text-xs text-center text-muted-foreground">
                  New here?{' '}
                  <button type="button" className="underline" onClick={() => setActiveTab('register')}>
                    Create an account
                  </button>
                </p>
              </form>
            </TabsContent>

            {/* REGISTER TAB */}
            <TabsContent value="register">
              <form onSubmit={handleRegister} className="space-y-4">
                {/* The most important choice on the form, so it comes first and isn't a hidden default. */}
                <div className="space-y-2">
                  <Label>I want to</Label>
                  <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account type">
                    {([
                      { value: 'JOBSEEKER', title: 'Find a job', hint: 'Job seeker', icon: User },
                      { value: 'EMPLOYER', title: 'Hire people', hint: 'Employer', icon: Briefcase },
                    ] as const).map((option) => {
                      const selected = registerUserType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={isLoading}
                          onClick={() => setRegisterUserType(option.value)}
                          className={`rounded-md border p-3 text-left transition-colors ${
                            selected ? 'border-foreground bg-card ring-1 ring-foreground' : 'border-border bg-card/50 hover:border-foreground/50'
                          }`}
                        >
                          <option.icon className={`h-5 w-5 mb-1 ${selected ? 'text-primary' : 'text-muted-foreground'}`} />
                          <p className="font-medium text-sm">{option.title}</p>
                          <p className="text-xs text-muted-foreground">{option.hint}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="register-name">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="register-name"
                      type="text"
                      placeholder="John Doe"
                      className="pl-10"
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="register-email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="register-email"
                      type="email"
                      placeholder="you@example.com"
                      className="pl-10"
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">We'll send your verification code here</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="register-phone">Phone Number</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="register-phone"
                      type="tel"
                      placeholder="9876543210"
                      className="pl-10"
                      maxLength={10}
                      value={registerPhone}
                      onChange={(e) => setRegisterPhone(e.target.value.replace(/\D/g, ''))}
                      disabled={isLoading}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">10-digit Indian mobile number. Used for your profile only, not for verification.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="register-password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="register-password"
                      type={passwordType}
                      placeholder="••••••••"
                      className="pl-10"
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">Minimum 8 characters</p>
                    {showPasswordToggle}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="register-confirm-password">Confirm Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="register-confirm-password"
                      type={passwordType}
                      placeholder="••••••••"
                      className="pl-10"
                      value={registerConfirmPassword}
                      onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating account...
                    </>
                  ) : (
                    'Create Account'
                  )}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
      </div>

      {/* OTP Modal */}
      <OtpModal
        open={showOtpModal}
        onClose={() => setShowOtpModal(false)}
        onSubmit={handleVerifyOtp}
        onResend={() => resendOtp(otpEmail, otpPurpose)}
        email={otpEmail}
        title={otpPurpose === 'login' ? 'Check your email to sign in' : 'Check your email to verify your account'}
      />

      {/* Forgot Password Modal */}
      <ForgotPasswordModal
        isOpen={showForgotPassword}
        initialEmail={loginEmail}
        onClose={() => setShowForgotPassword(false)}
        onSuccess={() => {
          setShowForgotPassword(false);
          showToast.success('Password reset successful! Please login with your new password.');
        }}
      />
    </div>
  );
}
