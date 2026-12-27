import { Link } from "react-router-dom";

const Terms = () => {
  return (
    <div className="min-h-[calc(100dvh-4rem)] w-full bg-canvas text-ink font-sans flex flex-col justify-between">
      <main className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="bg-surface border border-line rounded-2xl p-6 sm:p-10">
          <header className="mb-8 pb-6 border-b border-line">
            <p className="text-xs font-medium text-accent-text mb-2">
              Legal
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink mb-3">
              Terms of Service
            </h1>
            <p className="text-sm text-ink-muted">
              Last updated: December 2026. Plain-language terms for using HabitFlow.
            </p>
          </header>

          <article className="space-y-8 text-sm sm:text-base leading-relaxed text-ink-muted">
            <section aria-labelledby="terms-service">
              <h2
                id="terms-service"
                className="text-xl font-semibold text-ink mb-3"
              >
                1. Free, Open-Source Habit Tracker
              </h2>
              <p>
                HabitFlow is a free, open-source personal habit tracker provided for individual
                productivity and self-tracking. By creating an account or using the application, you
                agree to use the service responsibly and in compliance with applicable laws.
              </p>
            </section>

            <section aria-labelledby="terms-accounts">
              <h2
                id="terms-accounts"
                className="text-xl font-semibold text-ink mb-3"
              >
                2. Your Account &amp; Content
              </h2>
              <p>
                You are responsible for maintaining the confidentiality of your login credentials and
                for the habits, notes, and data you record in your account. You retain ownership of
                all data you enter and may export or delete it at any time from your Profile page.
              </p>
            </section>

            <section aria-labelledby="terms-acceptable-use">
              <h2
                id="terms-acceptable-use"
                className="text-xl font-semibold text-ink mb-3"
              >
                3. Acceptable Use
              </h2>
              <p>
                You agree not to abuse, disrupt, or attempt unauthorized access to HabitFlow&apos;s
                servers, APIs, or other users&apos; accounts, and not to bypass rate limits or
                automated protections.
              </p>
            </section>

            <section aria-labelledby="terms-availability">
              <h2
                id="terms-availability"
                className="text-xl font-semibold text-ink mb-3"
              >
                4. Availability &amp; Disclaimer
              </h2>
              <p>
                HabitFlow is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis
                without warranties of any kind. While we take care to protect your data and keep the
                service reliable, we are not liable for any indirect or incidental damages arising from
                service interruptions or data loss. Please use the built-in export tool periodically
                if you wish to keep local backups.
              </p>
            </section>
          </article>

          <nav
            aria-label="Legal navigation"
            className="mt-10 pt-6 border-t border-border-subtle flex flex-wrap items-center gap-4"
          >
            <Link
              to="/"
              className="hf-control min-h-[44px] inline-flex items-center px-4 py-2 rounded-lg bg-surface-elevated border border-line text-sm font-medium text-ink hover:border-accent-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Back to Home
            </Link>
            <Link
              to="/privacy"
              className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-accent-text hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Privacy Policy
            </Link>
          </nav>
        </div>
      </main>
    </div>
  );
};

export default Terms;
