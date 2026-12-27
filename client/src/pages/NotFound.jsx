import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NotFound = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-[70vh] w-full flex flex-col justify-between p-4 sm:p-8 font-sans text-ink">
      <main className="my-auto text-center flex flex-col items-center justify-center px-2 py-8 sm:py-12">
        <div className="bg-surface border border-line rounded-2xl p-8 sm:p-10 max-w-md w-full flex flex-col items-center space-y-4">
          <h1 className="text-6xl font-semibold text-accent-text tracking-tight leading-none tabular-nums">
            404
          </h1>

          <h2 className="text-xl font-semibold text-ink tracking-tight">
            Page not found
          </h2>

          <p className="text-sm text-ink-muted max-w-xs mx-auto">
            The page you are looking for does not exist.
          </p>

          <Link
            to={user ? "/dashboard" : "/"}
            className="hf-control min-h-[44px] inline-flex items-center px-5 py-2.5 bg-accent hover:bg-accent-hover text-accent-ink font-medium text-sm rounded-lg"
          >
            {user ? "Back to Today" : "Back home"}
          </Link>
        </div>
      </main>

      <footer className="w-full text-center text-xs text-ink-muted tabular-nums">
        © 2026 HabitFlow
      </footer>
    </div>
  );
};

export default NotFound;
