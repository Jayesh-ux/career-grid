# CareerGrid frontend: codebase overview

Last updated 2026-12-06. This replaces the December 2025 summary, which no longer matched the code.

CareerGrid is a job portal for jobseekers, employers (company admins and recruiters) and a CareerGrid super admin. This repo is the React frontend. The backend is the separate `job-portal` repo, and its `docs/` folder has the project documentation (mail setup, the candidate matching plan, test plans, demo data). Start with `job-portal/docs/README.md`.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000 (the backend allows 3000 and 5173; set CORS_ALLOWED_ORIGINS for others)
npm run lint       # CI runs this, keep it at 0 errors
npm run build
```

The three backend services must be running: user-service on 8080, profile-service on 8081, job-service on 8082. Point the frontend elsewhere with `VITE_USER_SERVICE_URL`, `VITE_PROFILE_SERVICE_URL` and `VITE_JOB_SERVICE_URL`. `VITE_API_TIMEOUT` is optional.

For demo accounts and data, run `job-portal/docs/demo-data/seed_demo.py`. Its README lists the logins (password `Demo@1234`).

CI is `.github/workflows/frontend-ci.yml`: install, lint, build.

## Stack

React 18, TypeScript, Vite, React Router, TanStack Query, Axios, Tailwind with shadcn/ui (Radix), react-hook-form + zod, lucide icons, Recharts, sonner toasts.

Design: an editorial light theme. Paper background, ink text, vermilion accent (`Button variant="accent"`), Fraunces for display type. The tokens are in `src/index.css` and `tailwind.config.ts`.

## Layout

| Path | What's there |
|---|---|
| `src/App.tsx` | All routes. `Page role=...` and `PrivateRoute` guard by role (JOBSEEKER, EMPLOYER, SUPER_ADMIN). |
| `src/lib/apiClient.ts` | One Axios client per service. Attaches the JWT and clears the session on a 401 (except public endpoints). `getApiErrorMessage` turns server errors into readable text. |
| `src/lib/services/` | API calls grouped by area: jobs, profiles, users, company invites, subscriptions, talent pool, directory, messages, notifications, alerts, admin. Pages call these through React Query. |
| `src/context/` | `AuthContext` (session, user, role), `ProfileContext` (the jobseeker's profile, experience, education, skills), `JobContext`. |
| `src/hooks/` | Data hooks: `useJobApi`, `useProfileApi`, `useCompanies`, `useSkills`, `useSubscription`, `useReviews`, `useEmployerProfile`. |
| `src/lib/` | Helpers: `labels.ts` (enum labels), `jobDisplay.ts`, `matching.ts` / `applicantFilters.ts`, `pagination.ts`, `validation.ts`, `contact.ts` (the sales contact email, still a placeholder). |
| `src/components/` | Shared pieces by area: `matching/` (match badge, applicant filters, sort), `talent/`, `directory/`, `notifications/`, `messages/`, `admin/` (plan dialogs), `company/`, `audit/`, `charts/`. `ui/` is shadcn. |
| `src/pages/` | One file per screen (see below). |
| `src/api/types/openapi.ts` | Generated API types. |

## Screens

**Public:** home (`/`), find jobs (`/find-jobs`), job detail (`/job/:id`), companies and reviews (`/companies`), pricing (`/pricing`, plans are arranged with the CareerGrid team; there's no checkout), sign in / register (`/auth`).

**Links from emails:** company admin invite (`/company/join/:token`, shows the company and its plan), talent-pool invite (`/talent/join/:token`) and opt-out (`/talent/opt-out/:token`).

**Jobseeker:**
- Dashboard.
- Profile, experience, education and skills.
- "Let employers find me" (the candidate directory opt-in, with consent wording and per-company hiding).
- Applications and their tracking.
- Job alerts (`/alerts`).
- Messages and notifications.

**Employer:**
- Dashboard.
- Post or edit a job.
- My jobs.
- Applicants per job:
  - match scores with a breakdown;
  - filters by skill, experience, location, notice period and salary;
  - sort by best match.
- All applicants.
- Find candidates (`/employer/directory`, paid plans only):
  - anonymous cards;
  - unlocking contact details uses the plan's allowance and notifies the candidate;
  - unlocked people can be saved to the talent pool.
- Talent pool (`/company/talent`):
  - add or import people, with resumes;
  - search inside resume text;
  - suggestions for a job.
- Seats, insights, audit log, employer profile.
- Messages and notifications.

**Super admin** (`/admin`):
- Onboard a company and put it on a plan (the company admin gets an email).
- Change or cancel plans.
- Users, jobs, reviews.

## How some things work

- **Plans and money.** Payments happen outside the platform. Only the super admin starts, changes or cancels a company's plan. Company admins see their plan and a "contact us" message.
- **Messaging.**
  - A conversation can only start from a job application, by the applicant or the employer who owns the job. After that, either side can reply.
  - "Delete conversation" removes it only for the person who deletes it. A new message brings it back.
- **Notifications** are fetched on an interval (no WebSocket). The bell in the header shows the unread count.
- **Match scores** come from job-service and are rule based. Each score lists what matched and what was missing, so employers can see why. The plan and scoring rules are in `job-portal/docs/CANDIDATE_MATCHING_PLAN.md`.
- **Email.** The backend sends mail through SMTP when it's configured, and otherwise writes the messages to its log. See `job-portal/docs/MAIL_SETUP.md`.

## Testing

- `job-portal/docs/test-data/FRONTEND_TEST_PLAN.md` is the manual click-through of every journey.
- `job-portal/tests/smoke/` has API smoke tests that run against the live services and restore the demo data afterwards.
- `QOL_AUDIT.md` in this repo is the September 2026 quality-of-life audit and what came of it.
