import { Link } from "react-router-dom";
import { CONTACT_EMAIL } from '@/lib/contact';
import { Logo } from "@/components/brand/Logo";

// Only pages that exist.
const SECTIONS = [
  {
    title: "Jobseekers",
    links: [
      { name: "Find jobs", href: "/find-jobs" },
      { name: "Companies", href: "/companies" },
      { name: "My profile", href: "/profile/jobseeker/me" },
      { name: "My applications", href: "/applications" },
    ],
  },
  {
    title: "Employers",
    links: [
      { name: "Post a job", href: "/post-job" },
      { name: "My jobs", href: "/employer/jobs" },
      { name: "Pricing", href: "/pricing" },
      { name: "Employer profile", href: "/profile/employer/me" },
    ],
  },
];

/** `flush` drops the top margin when the footer follows a full-bleed section. */
export default function Footer({ flush = false }: { flush?: boolean }) {
  return (
    <footer className={`${flush ? "" : "mt-20 "}border-t-2 border-foreground`}>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 py-12 md:grid-cols-12">
          <div className="md:col-span-6 space-y-4">
            <Logo />
            <p className="max-w-sm text-muted-foreground leading-relaxed">
              Jobs, companies and hiring in one place, for the people looking and the teams hiring.
            </p>
            <a href={`mailto:${CONTACT_EMAIL}`} className="inline-block text-sm link-draw">{CONTACT_EMAIL}</a>
          </div>
          {SECTIONS.map((section) => (
            <div key={section.title} className="md:col-span-3">
              <p className="eyebrow mb-4">{section.title}</p>
              <ul className="space-y-2.5">
                {section.links.map((link) => (
                  <li key={link.name}>
                    <Link to={link.href} className="text-sm hover:text-primary transition-colors">
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2 border-t border-foreground/15 py-5 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} CareerGrid</p>
          <p className="font-mono uppercase tracking-[0.18em]">Made in India</p>
        </div>
      </div>
    </footer>
  );
}
