import { Link } from "react-router-dom";

const NotFound = () => {
  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between p-6 sm:p-8 font-sans text-ink">
      {/* Main Centered 404 Content */}
      <main className="my-auto text-center flex flex-col items-center justify-center px-4 py-12">
        <h1 className="text-8xl sm:text-9xl font-black text-accent-text tracking-tight leading-none mb-4">
          404
        </h1>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight mb-2">
          Page Not Found
        </h2>

        <p className="text-sm sm:text-base text-ink-muted max-w-md mx-auto mb-8">
          The habit you're looking for doesn't exist.
        </p>

        <Link
          to="/"
          className="min-h-[44px] inline-flex items-center px-6 py-3.5 bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm rounded-xl transition-all shadow-md shadow-teal-500/20 active:scale-[0.98]"
        >
          Go Back Home
        </Link>
      </main>

      {/* Footer */}
      <footer className="w-full text-center text-xs text-ink-subtle font-medium">
        © {new Date().getFullYear()} HabitFlow Technologies Inc. All rights reserved.
      </footer>
    </div>
  );
};

export default NotFound;
