import { useState } from "react";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { useAuth } from "@/context/AuthContext";
import { browseJobs } from "@/lib/services/jobService";
import { getAllCompaniesPage } from "@/lib/services/profileService";
import { Button } from "@/components/ui/button";

const POPULAR = ["Software engineer", "Product manager", "Data analyst", "UX designer", "Marketing"];

/**
 * Front page. A large serif headline, a dateline, and one long search bar,
 * set like the opening of a newspaper section rather than a hero banner.
 */
export default function HeroSection() {
  const [keyword, setKeyword] = useState("");
  const [place, setPlace] = useState("");
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const isEmployer = isAuthenticated && user?.userType === "EMPLOYER";

  // Real counts only; the section hides a figure until there is one to show.
  const { data: jobCount } = useQuery({
    queryKey: ["stat-open-jobs"],
    queryFn: async () => (await browseJobs({ page: 0, size: 1 })).totalElements ?? 0,
  });
  const { data: companyCount } = useQuery({
    queryKey: ["stat-companies"],
    queryFn: async () => ((await getAllCompaniesPage(0, 1)) as { totalElements?: number }).totalElements ?? 0,
  });

  const search = (event?: React.FormEvent, term = keyword) => {
    event?.preventDefault();
    const params = new URLSearchParams();
    if (term.trim()) params.append("search", term.trim());
    if (place.trim()) params.append("location", place.trim());
    const query = params.toString();
    navigate(`/find-jobs${query ? `?${query}` : ""}`);
  };

  const figures = [
    { value: jobCount, label: jobCount === 1 ? "open role" : "open roles" },
    { value: companyCount, label: companyCount === 1 ? "company hiring" : "companies hiring" },
  ].filter((f) => typeof f.value === "number" && f.value > 0);

  return (
    <section className="relative">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 lg:pt-16 pb-6 lg:pb-8">
        {/* Dateline */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foreground/15 pb-3">
          <p className="eyebrow">{format(new Date(), "EEEE, d MMMM yyyy")}</p>
          {figures.length > 0 && (
            <p className="eyebrow">
              {figures.map((f, i) => (
                <span key={f.label}>
                  {i > 0 && <span className="mx-2 text-foreground/30">/</span>}
                  <span className="text-foreground">{f.value!.toLocaleString("en-IN")}</span> {f.label}
                </span>
              ))}
            </p>
          )}
        </div>

        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 pt-10 lg:pt-14">
          <div className="lg:col-span-8">
            <h1 className="text-[2.75rem] leading-[1.02] sm:text-6xl lg:text-[5.5rem] xl:text-[6.25rem]">
              {isEmployer ? (
                <>
                  Hire the people who&rsquo;ll <span className="accent-italic">build</span> what&rsquo;s next.
                </>
              ) : (
                <>
                  Work that <span className="accent-italic">fits</span> the life you want.
                </>
              )}
            </h1>
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-foreground/15 lg:pl-8 flex flex-col justify-end gap-6">
            <p className="text-lg leading-relaxed text-muted-foreground">
              {isEmployer
                ? "Post roles, review applicants, schedule interviews and hire, with your whole team working from one company plan."
                : "Search open roles, read what employees say about a company, and follow every application and interview in one place."}
            </p>
            <div className="flex flex-wrap gap-3">
              {isEmployer ? (
                <>
                  <Button size="lg" variant="accent" onClick={() => navigate("/post-job")}>Post a job</Button>
                  <Button size="lg" variant="outline" onClick={() => navigate("/employer/jobs")}>My jobs</Button>
                </>
              ) : isAuthenticated ? (
                <Button size="lg" variant="outline" onClick={() => navigate("/applications")}>
                  My applications <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/auth?tab=register")}
                  className="group inline-flex items-center gap-2 text-sm font-medium"
                >
                  <span className="link-draw">Hiring? Post your first job free</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* One long search line */}
        <form
          onSubmit={search}
          role="search"
          className="mt-12 lg:mt-16 grid grid-cols-1 md:grid-cols-[1fr_auto_minmax(12rem,0.5fr)_auto] items-stretch border border-foreground bg-card rounded-md overflow-hidden"
        >
          <label className="flex items-center gap-3 px-4 h-14 md:h-16">
            <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Role, skill or company</span>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Role, skill or company"
              className="w-full bg-transparent text-base md:text-lg outline-none placeholder:text-muted-foreground"
            />
          </label>
          <span className="hidden md:block w-px bg-foreground/20 my-3" aria-hidden="true" />
          <label className="flex items-center gap-3 px-4 h-14 md:h-16 border-t border-foreground/15 md:border-t-0">
            <MapPin className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">City or remote</span>
            <input
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="City or remote"
              className="w-full bg-transparent text-base md:text-lg outline-none placeholder:text-muted-foreground"
            />
          </label>
          <Button type="submit" size="lg" variant="accent" className="h-14 md:h-16 rounded-none px-8 text-base">
            Search
          </Button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="eyebrow">Popular</span>
          {POPULAR.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => search(undefined, term)}
              className="text-muted-foreground hover:text-foreground link-draw"
            >
              {term}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
