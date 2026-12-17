import { Link } from "react-router-dom";

const Privacy = () => {
  return (
    <div className="relative min-h-screen w-full bg-canvas text-ink font-sans flex flex-col justify-between overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/4 w-[520px] h-[340px] rounded-full blur-[120px] z-0"
        style={{ background: "var(--hf-glow)" }}
      />

      <main className="relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="hf-glass-card rounded-3xl p-6 sm:p-10">
          <header className="mb-8 pb-6 border-b border-border-subtle">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-text mb-2">
              Legal &amp; Data Practices
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink mb-3">
              Privacy Policy
            </h1>
            <p className="text-sm text-ink-muted">
              Last updated: December 2026. HabitFlow is designed to collect only what is needed to
              track your habits reliably across your devices.
            </p>
          </header>

          <article className="space-y-8 text-sm sm:text-base leading-relaxed text-ink-muted">
            <section aria-labelledby="privacy-stored-data">
              <h2
                id="privacy-stored-data"
                className="text-xl font-semibold text-ink mb-3"
              >
                1. What HabitFlow Stores
              </h2>
              <p className="mb-3">
                When you create an account and use HabitFlow, we store only the data required to
                provide your habit-tracking experience:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-ink">Account details:</strong> your username, email
                  address, hashed password, optional profile avatar, and your chosen IANA timezone
                  (used so day boundaries match your local clock).
                </li>
                <li>
                  <strong className="text-ink">Habits &amp; completions:</strong> habit names,
                  schedules, categories, optional minimum versions, daily completion/skip records
                  (<code className="px-1.5 py-0.5 rounded hf-nested-card text-xs text-ink">YYYY-MM-DD</code>{" "}
                  date keys), and any notes you attach.
                </li>
                <li>
                  <strong className="text-ink">Optional push subscriptions:</strong> if you enable
                  web push reminders, we store your browser&apos;s Web Push endpoint and VAPID
                  subscription keys solely to deliver scheduled reminders.
                </li>
              </ul>
            </section>

            <section aria-labelledby="privacy-cookies">
              <h2
                id="privacy-cookies"
                className="text-xl font-semibold text-ink mb-3"
              >
                2. Cookies &amp; Authentication
              </h2>
              <p>
                HabitFlow uses a single essential authentication cookie configured with{" "}
                <code className="px-1.5 py-0.5 rounded hf-nested-card text-xs text-ink">
                  HttpOnly
                </code>{" "}
                and{" "}
                <code className="px-1.5 py-0.5 rounded hf-nested-card text-xs text-ink">
                  SameSite=Lax
                </code>{" "}
                (plus{" "}
                <code className="px-1.5 py-0.5 rounded hf-nested-card text-xs text-ink">
                  Secure
                </code>{" "}
                in production) to keep you signed in. We do not use third-party advertising or
                cross-site tracking cookies.
              </p>
            </section>

            <section aria-labelledby="privacy-ai">
              <h2
                id="privacy-ai"
                className="text-xl font-semibold text-ink mb-3"
              >
                3. Optional Gemini AI Boundaries
              </h2>
              <p>
                AI features (such as weekly narrative summaries, natural-language command parsing,
                and habit sizing suggestions) are optional and disabled unless enabled by the
                deployment. When active, only the minimum context needed—your habit names,
                aggregate completion statistics, and your direct prompt—is sent to the Gemini API.
                Your email address, profile avatar, and raw completion notes are never sent unless you
                explicitly opted in to include notes. Any write action proposed by AI requires your
                explicit confirmation before modifying data.
              </p>
            </section>

            <section aria-labelledby="privacy-export-delete">
              <h2
                id="privacy-export-delete"
                className="text-xl font-semibold text-ink mb-3"
              >
                4. Exporting &amp; Deleting Your Data
              </h2>
              <p className="mb-4">
                You remain in full control of your data at all times from your{" "}
                <Link
                  to="/profile"
                  className="inline-flex items-center min-h-[44px] py-1 font-semibold text-accent-text underline underline-offset-4 hover:opacity-80 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
                >
                  Profile
                </Link>{" "}
                page:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong className="text-ink">Export your data:</strong> download a complete JSON or
                  CSV archive of your habits and completion history via{" "}
                  <code className="px-1.5 py-0.5 rounded hf-nested-card text-xs text-ink">
                    GET /api/v1/me/export
                  </code>
                  .
                </li>
                <li>
                  <strong className="text-ink">Delete your account:</strong> permanently delete your
                  account, habits, completions, and push subscriptions via{" "}
                  <code className="px-1.5 py-0.5 rounded hf-nested-card text-xs text-ink">
                    DELETE /api/v1/me
                  </code>
                  . Deletion is immediate and irreversible.
                </li>
              </ul>
            </section>
          </article>

          <nav
            aria-label="Legal navigation"
            className="mt-10 pt-6 border-t border-border-subtle flex flex-wrap items-center gap-4"
          >
            <Link
              to="/"
              className="hf-btn-lively min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl hf-nested-card text-sm font-semibold text-ink hover:border-accent-text transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Back to Home
            </Link>
            <Link
              to="/terms"
              className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold text-accent-text hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Terms of Service
            </Link>
          </nav>
        </div>
      </main>
    </div>
  );
};

export default Privacy;
