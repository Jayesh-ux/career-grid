import Header from '@/components/Header';
import HeroSection from '@/components/HeroSection';
import FeaturedJobs from '@/components/FeaturedJobs';
import CompanyShowcase from '@/components/CompanyShowcase';
import EmployerBand from '@/components/EmployerBand';
import Footer from '@/components/Footer';

/**
 * Public landing page.
 *
 * Front page: headline and search, the latest roles as a numbered index, the
 * company directory, and an ink band for employers.
 */
const Index = () => (
  <div className="min-h-screen bg-background">
    <Header />
    <main>
      <HeroSection />
      <FeaturedJobs />
      <CompanyShowcase />
      <EmployerBand />
    </main>
    <Footer flush />
  </div>
);

export default Index;
