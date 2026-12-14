import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppHeader } from "@/components/app-header";
import { LoginCard } from "@/components/login-card";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getMe, type Profile } from "@/lib/meetings.functions";
import { REPORT_TARGET_LABEL, reasonLabel } from "@/lib/moderation";
import {
  amIModerator,
  listReports,
  resolveReport,
  type ReportRow,
} from "@/lib/moderation.functions";
import {
  listPartnerRedemptions,
  type PartnerRedemptionSummary,
} from "@/lib/partners.functions";

export const Route = createFileRoute("/moderation")({
  head: () => ({
    meta: [
      { title: "Reports | ALL DAY NA" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ModerationPage,
});

function ModerationPage() {
  const { user, isPending } = useCurrentUserState();
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [moderator, setModerator] = useState<boolean | null>(null);
  const [reports, setReports] = useState<ReportRow[] | null>(null);
  const [payouts, setPayouts] = useState<PartnerRedemptionSummary[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getMe()
      .then((result) => {
        if (!cancelled) setProfile(result.profile);
      })
      .catch(() => {
        if (!cancelled) setProfile(null);
      });
    amIModerator()
      .then((result) => {
        if (cancelled) return;
        setModerator(result.moderator);
        if (!result.moderator) return;
        return Promise.all([
          listReports().then((rows) => {
            if (!cancelled) setReports(rows ?? []);
          }),
          listPartnerRedemptions().then((rows) => {
            if (!cancelled) setPayouts(rows ?? []);
          }),
        ]);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setModerator(false);
        setError(err instanceof Error ? err.message : "Could not open reports.");
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  function handle(report: ReportRow, action: "dismiss" | "remove") {
    setBusy(report.id);
    setError("");
    void resolveReport({ data: { id: report.id, action } })
      .then((result) => {
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setReports((current) => current?.filter((row) => row.id !== report.id) ?? []);
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Could not update that report."),
      )
      .finally(() => setBusy(""));
  }

  if (isPending || (user && profile === undefined)) {
    return (
      <main className="grid min-h-screen place-items-center">
        <p className="text-muted">Opening reports…</p>
      </main>
    );
  }
  if (!user) return <LoginCard />;
  if (!profile) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16">
        <p className="text-fg">Choose a first name before opening reports.</p>
        <Link to="/" className="mt-4 inline-block text-primary">
          Back to meetings
        </Link>
      </main>
    );
  }
  if (moderator === false) {
    return (
      <div className="min-h-screen">
        <AppHeader profile={profile} />
        <main className="mx-auto max-w-lg px-4 py-16">
          <h1 className="font-display text-3xl text-fg">Not available</h1>
          <p className="mt-2 text-muted">
            This page is for the person who reviews reports. If something needs attention, email{" "}
            <a href="mailto:support@alldayna.xyz" className="text-primary underline-offset-4 hover:underline">
              support@alldayna.xyz
            </a>
            .
          </p>
          <Link to="/" className="mt-6 inline-block text-primary">
            Back to meetings
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader profile={profile} />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <p className="text-sm font-medium text-primary">Member safety</p>
        <h1 className="mt-2 font-display text-4xl text-fg">Reports</h1>
        <p className="mt-3 text-muted">
          Reports are shown oldest first. Every one is answered within 24 hours. Removing content
          hides it from everyone without deleting the report.
        </p>

        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}

        {moderator === null && <p className="mt-6 text-muted">Loading reports…</p>}
        {reports?.length === 0 && (
          <section className="mt-6 rounded-lg border border-border bg-surface p-5">
            <p className="font-semibold text-fg">Nothing open.</p>
            <p className="mt-1 text-sm text-muted">New reports appear here as they come in.</p>
          </section>
        )}

        <ul className="mt-6 space-y-3">
          {reports?.map((report) => (
            <li key={report.id} className="rounded-lg border border-border bg-surface p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-fg">
                  {report.targetName}
                  <span className="font-normal text-muted">
                    {" "}
                    · {REPORT_TARGET_LABEL[report.targetKind]}
                  </span>
                </p>
                <p className="text-xs text-muted">
                  {new Date(report.createdAt).toLocaleString()}
                </p>
              </div>
              <p className="mt-1 text-sm text-primary">{reasonLabel(report.reason)}</p>
              {report.content ? (
                <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-sm text-fg">
                  {report.content}
                </p>
              ) : report.targetKind === "member" ? (
                <p className="mt-2 text-sm text-muted">Reported as a member, not one item.</p>
              ) : (
                <p className="mt-2 text-sm text-muted">The content is no longer available.</p>
              )}
              {report.details && (
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  “{report.details}”
                </p>
              )}
              <p className="mt-2 text-xs text-muted">Reported by {report.reporterName}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy === report.id}
                  onClick={() => handle(report, "dismiss")}
                  className="h-11 rounded-lg border border-border px-4 text-sm font-semibold text-fg disabled:opacity-60"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  disabled={busy === report.id}
                  onClick={() => handle(report, "remove")}
                  className="h-11 rounded-lg border border-danger px-4 text-sm font-semibold text-danger disabled:opacity-60"
                >
                  {report.targetKind === "member" ? "Hide member" : "Remove content"}
                </button>
              </div>
            </li>
          ))}
        </ul>

        <section className="mt-10">
          <h2 className="font-display text-2xl text-fg">Partner deals</h2>
          <p className="mt-1 text-sm text-muted">
            Codes members claimed. Bill a partner from this count.
          </p>
          {payouts === null && <p className="mt-3 text-sm text-muted">Loading counts…</p>}
          {payouts && (
            <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-surface px-4">
              {payouts.map((row) => (
                <li
                  key={row.partnerId}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-3"
                >
                  <span className="text-sm text-fg">{row.name}</span>
                  <span className="text-sm text-muted">
                    {row.thisMonth} this month · {row.total} total
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
