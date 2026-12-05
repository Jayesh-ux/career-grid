import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="container mx-auto px-4 py-16 sm:py-24">
      <div className="grid gap-8 border-t-2 border-foreground pt-6 lg:grid-cols-12">
        <p className="lg:col-span-5 font-display text-[7rem] sm:text-[10rem] leading-none text-primary italic">404</p>
        <div className="lg:col-span-7 lg:pt-6">
          <p className="eyebrow mb-3">Page not found</p>
          <h1 className="text-4xl sm:text-5xl leading-[1.08] mb-4">This page isn&rsquo;t on the grid.</h1>
          <p className="text-muted-foreground mb-8 max-w-md">
            The link may be broken, or the page may have moved.
          </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/find-jobs">Find jobs</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/">Go to home</Link>
        </Button>
        {window.history.length > 1 && (
          <Button variant="ghost" onClick={() => navigate(-1)}>
            Go back
          </Button>
        )}
      </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
