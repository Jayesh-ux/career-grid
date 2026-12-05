import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoMark } from '@/components/brand/Logo';

const POINTS = [
  { n: '01', title: 'Post in minutes', body: 'Start free with three live postings. Add skills, salary and a deadline so the right people find you.' },
  { n: '02', title: 'Hire as a team', body: 'One company plan, a seat for every recruiter, and a shared pipeline from new applicant to hire.' },
  { n: '03', title: 'See what’s working', body: 'Team insights show how each seat is used. The audit log records who did what, and when.' },
];

/** Inverted ink section on the landing page that speaks to employers. */
export default function EmployerBand() {
  const navigate = useNavigate();
  return (
    <section className="bg-foreground text-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-background/60 mb-4">03 / For employers</p>
            <h2 className="text-4xl lg:text-6xl leading-[1.05]">
              Hiring is a <span className="font-display italic text-[#F08A6E]">team</span> sport.
            </h2>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" variant="accent" onClick={() => navigate('/auth?tab=register')}>
                Start hiring free
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-background/50 text-background hover:bg-background hover:text-foreground"
                onClick={() => navigate('/pricing')}
              >
                See plans <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <ol className="lg:col-span-7 grid gap-px bg-background/15 sm:grid-cols-3 rounded-md overflow-hidden">
            {POINTS.map((p) => (
              <li key={p.n} className="bg-foreground p-6">
                <span className="font-mono text-sm text-background/50">{p.n}</span>
                <h3 className="mt-6 text-2xl">{p.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-background/70">{p.body}</p>
              </li>
            ))}
          </ol>
        </div>
        <LogoMark className="mt-14 h-8 w-8 text-background/40" />
      </div>
    </section>
  );
}
