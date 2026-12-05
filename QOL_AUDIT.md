# CareerGrid frontend: quality-of-life audit

Full read-through of `career-grid/src` on 2026-09-27, split into three areas (jobseeker, employer/company, shared/auth/landing). Each item was checked against the code, and where behaviour depends on the server, against the backend too. Paths are relative to `career-grid/src/`.

**Sizes:** S is a small, contained change (under an hour). M touches a few files or adds a small component. L is a new page or feature.

Already done, so not listed: the dead dashboard buttons, profile create/edit, withdrawing applications, cache leaks between users, and the employer profile form now hiding company fields when joining a company.

---

## P1: broken, misleading, or a dead end

> **Status: all 24 done (2026-09-27).** `/jobs` now redirects to `/find-jobs` instead of being fixed separately.
> Picked up alongside, from P2/P3:
> - #32: signed-in users on `/auth` are redirected.
> - #33: meeting links are clickable.
> - #38: after activating a plan, the admin lands on Team & seats.
> - The toasts use the dark theme.
> - The error toasts on the company pages no longer fire on every re-render.
> - Pagination is hidden when there's only one page.
> - The schedule-interview form resets each time it opens.

These are things that visibly don't work, or that let the user go down a path that fails.

### Access and navigation

| # | Issue | Where | Fix | Size |
|---|---|---|---|---|
| 1 | Any signed-in user can open any page. A jobseeker on `/post-job` sees the full form, and a 403 shows up as a "quota" message. Employers can open `/applications` and `/profile/jobseeker/*`. | `App.tsx:37-41` | Add a `RoleRoute` that redirects to the user's home page with a toast | M |
| 2 | After sign-in you always land on `/dashboard`, never on the page you came from. `PrivateRoute` doesn't pass `state.from`, and nor do the JobCard and JobDetail sign-in redirects. | `App.tsx:40`, `JobDetail.tsx:81,101`, `JobCard.tsx:82,114` | Pass `state={{ from: location }}` | S |
| 3 | About 22 footer links (About, Privacy, Blog…) lead to the 404 page. "Browse Jobs" points to the sign-in-only `/jobs`. | `Footer.tsx:34-68,205-228` | Keep only real links | S |
| 4 | The OTP dialog can't be closed (X, Esc and outside-click do nothing). In the header it also has no resend and no email shown. | `OtpModal.tsx:56`, `Header.tsx:385` | Add `onOpenChange`; pass `email` and `onResend` | S |
| 5 | The resend cooldown resets to 0 straight away, so users can spam Resend, and what they've typed is cleared. | `OtpModal.tsx:20-30` | Split into two effects | S |
| 6 | "Forgot password?" in the header modal does nothing. | `Header.tsx:295` | Open `ForgotPasswordModal` | S |
| 7 | "Verify email" sends a code, but there's nowhere to type it in (the `OtpModal` is imported but never rendered). | `Dashboard.tsx:69-81` | Render `OtpModal` wired to `verifyUpdatedEmail` | S |

### Job search (most filters don't work)

| # | Issue | Where | Fix | Size |
|---|---|---|---|---|
| 8 | Salary, experience and date-posted filters change state but are never sent to the API, so results never change. | `JobContext.tsx:318-334` | Map them into `searchCriteria`, or remove them | L |
| 9 | The job-type filter sends display labels ("Full-time") instead of enums (`FULL_TIME`), and only the first ticked type. | `FindJobs.tsx:164`, `JobDiscoveryPage.tsx:175` | Send enum values; single-select or all | M |
| 10 | The sort dropdown isn't connected to anything. | `FindJobs.tsx:250` | Wire it to `sortBy`/`sortDirection` | S |
| 11 | Landing-page search, popular-search badges and "View Jobs" on company cards all go to `/find-jobs?…`, but FindJobs never reads the URL, so users land on an unfiltered list. | `HeroSection.tsx:36-43`, `CompanyShowcase.tsx:141`, `FindJobs.tsx` | Seed filters from `useSearchParams` | S |
| 12 | `/find-jobs` only shows the first 20 results, with no pagination, and "Showing X of Y" counts only that page. | `FindJobs.tsx:28-49,237` | Add pagination; use `totalJobs` | M |
| 13 | Typed search text is wiped when you tick any other filter. | `FindJobs.tsx:21-22,66` | Keep one source of truth (URL params) | M |
| 14 | Clicking a card on `/jobs` only highlights it; there's no way to open the job. | `JobDiscoveryPage.tsx:268-275` | Link to `/job/:id` | S |

### Saving and applying

| # | Issue | Where | Fix | Size |
|---|---|---|---|---|
| 15 | The save heart on job cards always starts empty. Clicking an already-saved job fails with "Failed to save job". | `JobCard.tsx:56` | Initialise from the context's saved list | S |
| 16 | Saved jobs can't be seen anywhere; there's no list. | (none) | Add a "Saved" tab on `/applications` | M |
| 17 | "Apply now" is shown after the deadline has passed, and to users without a profile, who only find out from the server error. | `JobDetail.tsx:253` | Disable with "Applications closed" / "Create your profile to apply" | S |
| 18 | "Write a Review" is shown to everyone, including employers and signed-out visitors. The backend needs a jobseeker profile, so they fill in the whole form and then fail. | `companies/[companyId].tsx:104` | Show it only to jobseekers who have a profile | S |

### Employer actions that are sure to fail

| # | Issue | Where | Fix | Size |
|---|---|---|---|---|
| 19 | When over quota, the Post a Job form stays enabled until the 403 on submit. The same goes for Reopen on My Jobs and the dashboard buttons after "allowance used". | `PostJob.tsx:83`, `EmployerJobsPage.tsx:122`, `Dashboard.tsx:611,675` | Read `canPostJob`; disable and link to `/pricing` | S |
| 20 | Post a Job and My Jobs are active before the employer has a profile, so they only lead to errors. | `Dashboard.tsx:611-616` | Show a single "Set up your profile" call to action | S |
| 21 | Non-admin company members see "Upgrade plan", then get told "Create your company profile first", which is wrong. | `Dashboard.tsx:687`, `Pricing.tsx:71-76` | Tell members to "ask your admin" instead | S |
| 22 | "Register your company" is shown to employers who already have a profile, and leads nowhere. | `companies/index.tsx:67` | Show it only when there's no profile | S |
| 23 | The interview picker allows past dates; the server then rejects them. | `JobApplicantsPage.tsx:363` | Set `min` to now | S |
| 24 | "Record feedback" is offered for interviews that haven't happened yet, and marks them COMPLETED. | `JobApplicantsPage.tsx:261` | Only show it after the scheduled time | S |

---

## P2: missing features that make flows painful

> **Status: done (2026-09-27).**
> - #44 and #45 no longer apply: `/jobs` redirects to `/find-jobs`.
> - #31 was solved by removing the duplicate header forms, so sign-in and registration only happen on `/auth`.
> - #28: a candidate snapshot (profile, skills, experience, education) shows in the applicant details. Email is not shown, because user-service doesn't expose it to other users; résumé upload doesn't exist yet.
> - Backend additions for P2:
>   - `GET /profiles/jobseeker/{id}/summary`
>   - The status filter on `GET /applications/employer/all` now works.

| # | Issue | Where | Fix | Size |
|---|---|---|---|---|
| 25 | A job can't be edited after posting. `updateJob` exists but isn't used, so a typo means close and repost (which also uses quota). | `EmployerJobsPage.tsx` | Edit action → PostJob pre-filled | L |
| 26 | The company admin can't edit the company after creating it. `useUpdateCompany` isn't used, and profile edits only change the employer's own copy. | `profile/employer/me.tsx` | "Edit company" for admins | M |
| 27 | Employers have no applicants view across all jobs and no hiring numbers. The stats and all-applications APIs exist but aren't used. | `Dashboard.tsx` EmployerDashboard | Dashboard tiles + "All applicants" | M–L |
| 28 | The applicant details panel doesn't show the candidate's email or résumé, so the employer can't contact them. | `JobApplicantsPage.tsx:226` | Show a mailto link and résumé link | S |
| 29 | Reject and Hire can't be undone in the UI, even though the backend allows it. | `JobApplicantsPage.tsx:128,197` | Add "Move back to Shortlisted" | S |
| 30 | Signing in from the header modal leaves the user where they were. `/auth` redirects instead; the two behave differently. | `Header.tsx:85,119` | Same post-login behaviour in both | S |
| 31 | The header and `/auth` register forms validate differently: the header has no minimum password length, no confirm field, and allows `+91`. | `Header.tsx:95` vs `AuthPage.tsx:95` | One shared `RegisterForm` | M |
| 32 | Signed-in users still see the login forms on `/auth`. | `AuthPage.tsx:21` | Redirect to `from` | S |
| 33 | Interview meeting links are plain text, not clickable. | `ApplicationTrackingPage.tsx:229` | Render as `<a target="_blank">` | S |
| 34 | The interviews card disappears when nothing is upcoming, and past or completed interviews are never shown. | `ApplicationTrackingPage.tsx:197` | Empty state + "Past interviews" | S |
| 35 | Profile completion doesn't say what's missing (the API returns `missingFields`). | `profile/jobseeker/me.tsx:282` | List the missing sections | S |
| 36 | The seats page has no seat limit or remaining count, no cancel-plan button and no history. Remove access and Revoke seat act with no confirmation. | `company/seats.tsx:134-176,235,301` | Add counts, cancel/history and confirms | M |
| 37 | Seats page: clicking Accept on one recruiter spins every row's buttons. | `company/seats.tsx:201,270,296` | Track which row is pending | S |
| 38 | After activating a plan the admin lands on `/dashboard`, not `/company/seats` where the next step is. | `Pricing.tsx:93` | Navigate to seats | S |
| 39 | After posting a job you land on the public job page, and Cancel goes to `/dashboard`, not My Jobs. | `PostJob.tsx:113,364` | Go to `/employer/jobs` | S |
| 40 | Post Job isn't pre-filled with industry/location from the employer profile, and `department` is in state but has no input. | `PostJob.tsx:53-64` | Pre-fill; add or remove Department | S |
| 41 | After submitting a review, the page says "No reviews yet. Be the first!", because it's pending approval. Users may submit again. | `companies/reviews/new.tsx:60` | "Your review is awaiting moderation" | S |
| 42 | Deactivating an account uses `window.prompt`, which shows the password in plain text. | `Dashboard.tsx:800` | AlertDialog with a masked input | S |
| 43 | Account name and phone can't be edited; the state and handlers are dead code. | `Dashboard.tsx:42-67` | Add the fields, or delete the code | M |
| 44 | Every keystroke on `/jobs` fires a request and blanks the list. | `JobDiscoveryPage.tsx:134,144` | Debounce; keep old results while loading | S |
| 45 | `/jobs` has its own hand-made apply modal (Esc doesn't work, no focus trap). | `JobDiscoveryPage.tsx:404-453` | Reuse `ApplicationModal` | S |

---

## P3: polish (forms, labels, copy, dark theme)

> **Status: done (2026-09-27).**
> - Shared display labels live in `src/lib/labels.ts`.
> - `pages/health.tsx` and `pages/JobDiscoveryPage.tsx` were deleted (unreferenced; still in git history).
> - The newsletter box and the fake address and phone were removed from the footer. The contact email is still a placeholder.
> - The landing stats are now real counts from the API.

### Forms and labels

- **Experience/education forms:**
  - When "currently working/studying" is ticked, the end date is disabled but still visible; hide it instead. When unticked, it isn't required and isn't checked to be after the start date. An empty end date shows "Invalid Date" or "Jan 1970". (`experience.tsx:239,325`, `education.tsx:221,325`)
  - Clearing salary or CGPA stores `NaN`. CGPA has no min/max and shows as "85.00" with no unit. (`experience.tsx:253`, `education.tsx:237,313`)
  - "Please fill in required fields" doesn't say which ones. Errors are generic instead of showing the server message. Labels aren't tied to their inputs.
  - Delete dialogs don't close on Esc and have no pending state. The edit form opens at the top without scrolling to it.
- **Skills:** removing a skill has no confirmation. The picker vanishes when the search matches nothing. It shows "null years" when years is empty. The category chips can't be clicked. (`skills.tsx:157,264,279,296`)
- **Raw enum values shown to users:**
  - Dashboard: "MONTH 1" and "• INTERMEDIATE", "8.5% / CGPA", and 0 months shows "Not specified". (`Dashboard.tsx:395,404,507,552`)
  - Experience badges: FULL_TIME, and `replace('_',' ')` only replaces the first underscore.
- **Change password:** placeholders only, no confirm field, no show/hide toggle. (`Dashboard.tsx:822`)
- **Show/hide toggles:** no password field in the app has one. The header modals have no link to switch between sign-in and register.
- **Registration fields:** the "I am a" role picker is near the bottom and silently defaults to Jobseeker; move it to the top as two cards.
- **Header modals:** they keep the old email and password after logout. The copy says a code is sent to your phone, and the button is labelled "Continue to OTP".
- **Forgot password:** it says "Redirecting to login…" but only closes. There's no resend, and the email isn't pre-filled.
- **Duplicate toasts:** sign-in, change password and deactivate each show two toasts (the context and the page both fire one).

### Employer pages

- **Rate dialog:** always opens at 4 instead of the existing rating.
- **Schedule dialog:** keeps the previous entries.
- **Applicants page:** the header says "0 applicants" while the list is still loading.
- **Close-job confirmation:** says it "stops applications" but doesn't mention that reopening costs quota.
- **Lists:** My Jobs and Applicants have no status tabs, filters or pagination (capped at 100).
- **Employer profile:**
  - Cancelling an edit loses the name fallback.
  - The website input isn't `type="url"`, and the website isn't shown as a link.
  - There's no link to Team & seats for admins.

### Company pages

- **Ratings:** companies nobody has reviewed show "0.0 ★". Show "No ratings yet" instead.
- **Company detail page:**
  - The error toast fires on every re-render.
  - It shows no size, HQ, founding year or open jobs.
  - Review cards repeat the job title and hide the sub-ratings.
- **Review form:**
  - Pros and cons look optional but need at least 10 characters.
  - The sub-ratings are free-typed numbers, while overall rating is a slider.

### Landing page and navigation

- **Hero section:**
  - The stats ("50K+ jobs, 2M+ seekers…") and "AI-powered matching" are made up.
  - "Hand-picked jobs" is really just the newest 6.
- **Signed-in users:** signed-in employers see only jobseeker marketing.
- **Hero search:**
  - It isn't a form, so Enter does nothing.
  - Hero is full-screen height on mobile.
- **Footer:**
  - The newsletter signup does nothing, and the social links are `#`.
  - The contact details are fake US data, and the copyright year is hard-coded to 2024.
- **Header:**
  - The active link isn't highlighted on sub-pages.
  - "Account" and "Dashboard & Settings" both go to the dashboard.
  - The mobile "Profile" button goes to the dashboard instead of the profile page.
- **Error screens:**
  - The 404 page has no header and does a full reload.
  - The crash screen shows a raw stack trace.
- **Pagination:** shows "Page 1 of 0" on empty lists.
- **Dead code:** `pages/health.tsx` isn't routed anywhere and uses a URL that doesn't exist.

### Dark theme

Hardcoded light colours make parts look like a white page inside the dark app:
- **Toasts:** `<Toaster>` has no `theme="dark"`, so every toast is white (`App.tsx:64`).
- **`/jobs` page:** `bg-gray-50`, `bg-blue-50`.
- **Status badges:** `bg-*-100 text-*-800` on the Applications, My Jobs and Applicants pages.
- **"No profile" cards:** `bg-yellow-50`.
- **Company pages and CompanyCard:** `text-gray-*`, `text-blue-600`.
- **404 page:** `bg-gray-100`.

Fix: swap to theme tokens (`bg-background`, `text-muted-foreground`, `text-primary`, `bg-primary/10`, `text-destructive`). One pass across the files.

---

## Suggested order

1. **Quick P1 wins (all S):**
   - Auth and navigation fixes: #2–7, #11, #14 and #15.
   - Employer actions that are sure to fail: #17–24.
   - The toast theme.

   This clears most of the "button does nothing / fails after I fill it in" moments.
2. **Role guards (#1)** plus redirect-when-signed-in (#32).
3. **Search that actually filters (#8–13).** This is the biggest single piece of work, and what jobseekers use most.
4. **Employer essentials:** edit job (#25), edit company (#26), candidate contact (#28), undo reject (#29).
5. **Dark-theme pass**, then the rest of P2/P3 as time allows.

The not-built features (review moderation, messaging, notifications, job alerts) are separate and not covered here.
