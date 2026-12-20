import { Link } from "react-router-dom";

const NotFound = () => {
  return (
    <div className="relative min-h-screen w-full bg-canvas flex flex-col justify-between p-6 sm:p-8 font-sans text-ink overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/4 w-[520px] h-[340px] rounded-full blur-[120px] z-0"
        style={{ background: "var(--hf-glow)" }}
      />

      {/* Main Centered 404 Content */}
      <main className="relative z-10 my-auto text-center flex flex-col items-center justify-center px-4 py-12">
        <div className="hf-glass-card rounded-3xl p-8 sm:p-12 max-w-lg w-full flex flex-col items-center">
          <h1 className="text-7xl sm:text-9xl font-semibold text-accent-text tracking-tight leading-none mb-4">
            404
          </h1>

          <h2 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight mb-2">
            Page Not Found
          </h2>

          <p className="text-sm sm:text-base text-ink-muted max-w-md mx-auto mb-8">
            The habit you&apos;re looking for doesn&apos;t exist.
          </p>

          <Link
            to="/"
            className="hf-btn-lively min-h-[44px] inline-flex items-center px-6 py-3.5 bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-sm rounded-xl transition-all shadow-sm"
          >
            Go Back Home
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full text-center text-xs text-ink-muted font-medium">
        © {new Date().getFullYear()} HabitFlow Technologies Inc. All rights reserved.
      </footer>
    </div>
  );
};

export default NotFound;
