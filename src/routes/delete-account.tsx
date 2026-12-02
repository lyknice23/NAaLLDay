import { createFileRoute, Link } from "@tanstack/react-router";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/delete-account")({
  head: () => ({
    meta: [
      { title: "Delete your account | ALL DAY NA" },
      {
        name: "description",
        content:
          "How to delete your ALL DAY NA account and the data stored with it, and what happens to it.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DeleteAccountPage,
});

const CONTACT_EMAIL = "support@alldayna.xyz";

const MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
  "Delete my ALL DAY NA account",
)}&body=${encodeURIComponent(
  "Please delete my ALL DAY NA account and the data stored with it.\n\nThe email address on my account is: \n",
)}`;

function DeleteAccountPage() {
  const { user, isPending } = useCurrentUserState();
  const signedIn = Boolean(user) && !user?.isDevFallback;

  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="font-display text-xl text-fg">
            ALL DAY NA
          </Link>
          <Link to={signedIn ? "/settings" : "/login"} className="text-sm text-muted hover:text-fg">
            {signedIn ? "Account" : "Sign in"}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
        <p className="text-sm font-medium tracking-wide text-primary">Your account</p>
        <h1 className="mt-2 font-display text-4xl leading-tight text-fg sm:text-5xl">
          Delete your account
        </h1>
        <p className="mt-4 leading-relaxed text-muted">
          You can delete your ALL DAY NA account yourself, at any time, without contacting us. It
          happens immediately and cannot be undone.
        </p>

        <section className="mt-8 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-display text-2xl text-fg">Delete it yourself</h2>
          {isPending ? (
            <p className="mt-2 text-sm text-muted">Checking whether you’re signed in…</p>
          ) : signedIn ? (
            <>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                You’re signed in. Open Account settings, type DELETE to confirm, and your account
                and its data are removed right away.
              </p>
              <Link
                to="/settings"
                className="mt-4 flex h-12 items-center justify-center rounded-lg bg-primary px-4 font-semibold text-primary-fg"
              >
                Go to Account settings
              </Link>
            </>
          ) : (
            <>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted">
                <li>
                  <Link to="/login" className="text-primary underline-offset-4 hover:underline">
                    Sign in
                  </Link>{" "}
                  to the account you want to delete.
                </li>
                <li>
                  Open <strong className="text-fg">Account settings</strong> — from the Account link
                  in the top bar, or directly at <span className="text-fg">/settings</span>.
                </li>
                <li>
                  Choose <strong className="text-fg">Delete your account</strong>, type DELETE, and
                  confirm.
                </li>
              </ol>
              <Link
                to="/login"
                className="mt-4 flex h-12 items-center justify-center rounded-lg bg-primary px-4 font-semibold text-primary-fg"
              >
                Sign in to delete
              </Link>
            </>
          )}
        </section>

        <section className="mt-6 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-display text-2xl text-fg">Can’t sign in?</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            If you no longer have access to the email address or password on the account, email us
            from any address and tell us the account email. We’ll verify the request and delete the
            account for you, normally within a few days.
          </p>
          <a
            href={MAILTO}
            className="mt-4 flex h-12 items-center justify-center rounded-lg border border-border px-4 font-semibold text-fg"
          >
            Email {CONTACT_EMAIL}
          </a>
        </section>

        <section className="mt-8 space-y-3 text-sm leading-relaxed text-muted">
          <h2 className="font-display text-2xl text-fg">What gets deleted</h2>
          <p>
            Your profile and display name, legal name, journal entries, clean date and clean-time
            milestones, sponsor board posts and comments, private sponsor connections, meeting
            sign-ups, attendance records, alerts, room presence and chat messages, accepted
            policy versions, and your sign-in itself. Any meeting you still have on the board is
            removed.
          </p>
          <h2 className="font-display text-2xl text-fg">What stays</h2>
          <p>
            Attendance verification letters we already issued stay verifiable from their reference,
            so a letter someone is relying on keeps working; those records are kept as described in
            our{" "}
            <Link to="/privacy" className="text-primary underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            . Copies of letters in your email inbox, and anything other members already saw or
            copied, are outside our control. Some information may remain in backups for a limited
            period or in records we must keep by law.
          </p>
          <p>
            Deleting your account does not stop transactional emails that were already sent, and it
            does not cancel a paid partner offer you arranged elsewhere.
          </p>
        </section>

        <footer className="mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-6 text-sm text-muted">
          <Link to="/" className="hover:text-fg">
            Meetings
          </Link>
          <Link to="/privacy" className="hover:text-fg">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:text-fg">
            Terms of Service
          </Link>
          <Link to="/help" className="hover:text-fg">
            Find help
          </Link>
        </footer>
      </main>
    </div>
  );
}
