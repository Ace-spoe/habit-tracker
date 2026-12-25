import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NotFound = () => {
  const { user } = useAuth();

  return (
    <div className="relative min-h-[70vh] w-full flex flex-col justify-between p-4 sm:p-8 font-sans text-ink overflow-x-clip">
      {/* Main Centered 404 Content */}
      <main className="relative z-10 my-auto text-center flex flex-col items-center justify-center px-2 py-8 sm:py-12">
        <div className="hf-glass-card rounded-3xl p-6 sm:p-12 max-w-lg w-full flex flex-col items-center">
          <h1 className="text-6xl sm:text-8xl font-semibold text-accent-text tracking-tight leading-none mb-3">
            404
          </h1>

          <h2 className="text-xl sm:text-3xl font-semibold text-ink tracking-tight mb-2">
            Page Not Found
          </h2>

          <p className="text-sm sm:text-base text-ink-muted max-w-md mx-auto mb-6">
            The page you&apos;re looking for doesn&apos;t exist.
          </p>

          <Link
            to={user ? "/dashboard" : "/"}
            className="hf-btn-lively min-h-[44px] inline-flex items-center px-6 py-3 bg-accent hover:bg-accent-hover text-accent-ink font-semibold text-sm rounded-xl transition-all shadow-sm"
          >
            {user ? "Go Back to Today" : "Go Back Home"}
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
