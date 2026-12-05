import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/brand/Logo";
import { useAuth } from "@/context/AuthContext";
import { MessagesLink, NotificationBell } from "@/components/notifications/NotificationBell";

/**
 * Masthead. Text-only navigation with an ink underline on the current section,
 * the way a publication marks its sections, instead of icon pills.
 */
export default function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  // Stay highlighted on sub-pages: "My Profile" on /profile/jobseeker/skills,
  // "My Jobs" on /employer/jobs/12. A trailing "/me" marks the section root.
  const isActive = (path: string) => {
    const section = path.replace(/\/me$/, "");
    return location.pathname === path || location.pathname.startsWith(`${section}/`);
  };

  const isJobseeker = isAuthenticated && user?.userType === "JOBSEEKER";
  const isEmployer = isAuthenticated && user?.userType === "EMPLOYER";
  const isSuperAdmin = isAuthenticated && user?.userType === "SUPER_ADMIN";
  const navItems = [
    { name: "Find jobs", path: "/find-jobs" },
    { name: "Companies", path: "/companies" },
    ...(isSuperAdmin
      ? [{ name: "Admin console", path: "/admin" }]
      : isJobseeker
        ? [
            { name: "Applications", path: "/applications" },
            { name: "Alerts", path: "/alerts" },
            { name: "Profile", path: "/profile/jobseeker/me" },
          ]
        : isEmployer
          ? [
              { name: "Post a job", path: "/post-job" },
              { name: "My jobs", path: "/employer/jobs" },
              { name: "Applicants", path: "/employer/applicants" },
              { name: "Find candidates", path: "/employer/directory" },
              { name: "Talent", path: "/company/talent" },
            ]
          : [{ name: "Pricing", path: "/pricing" }]),
  ];

  // Sign-in and registration live on /auth only (one set of validation, OTP and
  // forgot-password). `from` brings the user back to this page afterwards.
  const goToAuth = (tab: "login" | "register") =>
    navigate(tab === "register" ? "/auth?tab=register" : "/auth", { state: { from: location } });

  function onLogout() {
    logout();
    navigate("/");
  }

  const initial = (user?.name || user?.email || "U").charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-foreground/15 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-6">
          <Link to="/" className="shrink-0 rounded-sm focus-visible:outline-offset-4" aria-label="CareerGrid home">
            <Logo />
          </Link>

          <nav className="hidden md:flex h-full items-stretch gap-7" aria-label="Main">
            {navItems.map((item) => {
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center text-sm transition-colors ${
                    active ? "text-foreground font-medium" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.name}
                  {active && <span className="absolute inset-x-0 -bottom-px h-[2px] bg-foreground" aria-hidden="true" />}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2">
            {!isAuthenticated ? (
              <>
                <Button variant="ghost" onClick={() => goToAuth("login")}>Sign in</Button>
                <Button onClick={() => goToAuth("register")}>Create account</Button>
              </>
            ) : (
              <>
              {!isSuperAdmin && <MessagesLink />}
              <NotificationBell />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2.5 pl-1.5 pr-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground/70 font-display text-sm">
                      {initial}
                    </span>
                    {user?.name && <span className="text-sm font-medium max-w-[10rem] truncate">{user.name}</span>}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <p className="eyebrow">Signed in as</p>
                    <p className="mt-1 truncate text-sm">{user?.email}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/dashboard")}>Dashboard & settings</DropdownMenuItem>
                  {!isSuperAdmin && (
                    <DropdownMenuItem onClick={() => navigate(isEmployer ? "/profile/employer/me" : "/profile/jobseeker/me")}>
                      {isEmployer ? "Employer profile" : "My profile"}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={onLogout} className="text-destructive focus:text-destructive">
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              </>
            )}
          </div>

          {isAuthenticated && (
            <div className="ml-auto flex items-center md:hidden">
              {!isSuperAdmin && <MessagesLink />}
              <NotificationBell />
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-foreground/15 pb-5">
            <nav className="flex flex-col" aria-label="Main">
              {navItems.map((item, index) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-baseline gap-4 border-b border-border py-3.5 ${
                    isActive(item.path) ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  <span className="figure text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                  <span className="font-display text-xl">{item.name}</span>
                </Link>
              ))}
            </nav>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {!isAuthenticated ? (
                <>
                  <Button variant="outline" onClick={() => { goToAuth("login"); setIsMobileMenuOpen(false); }}>Sign in</Button>
                  <Button onClick={() => { goToAuth("register"); setIsMobileMenuOpen(false); }}>Create account</Button>
                </>
              ) : (
                <>
                  <Button variant="outline" onClick={() => { navigate("/dashboard"); setIsMobileMenuOpen(false); }}>Dashboard</Button>
                  <Button variant="ghost" onClick={() => { onLogout(); setIsMobileMenuOpen(false); }}>Sign out</Button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
