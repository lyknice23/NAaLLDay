import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppHeader } from "@/components/app-header";
import { LoginCard } from "@/components/login-card";
import { signOut } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { DELETE_ACCOUNT_CONFIRMATION, deleteMyAccount } from "@/lib/account.functions";
import { getMe, type Profile } from "@/lib/meetings.functions";
import { listBlocked, unblockMember } from "@/lib/moderation.functions";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Account settings | ALL DAY NA" },
      {
        name: "description",
        content: "Manage your ALL DAY NA account, including deleting it and its data.",
      },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user, isPending } = useCurrentUserState();
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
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
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (isPending || (user && !user.isDevFallback && profile === undefined)) {
    return (
      <main className="grid min-h-screen place-items-center">
        <p className="text-muted">Opening your account…</p>
      </main>
    );
  }
  if (!user) return <LoginCard />;

  return (
    <div className="min-h-screen">
      {profile ? <AppHeader profile={profile} /> : <PlainHeader />}
      <main className="mx-auto max-w-xl px-4 py-8">
        <h1 className="font-display text-4xl text-fg">Account</h1>
        <p className="mt-2 text-muted">
          {profile
            ? "What we hold for you, and how to end it."
            : "Your account is signed in but setup is not finished. You can still delete it here."}
        </p>

        {profile ? (
          <>
            <dl className="mt-6 divide-y divide-border rounded-xl border border-border bg-surface px-5">
              <Row label="Name in rooms" value={profile.displayName} />
              <Row label="Email" value={user.primaryEmail ?? "—"} />
              <Row
                label="Role"
                value={
                  profile.role === "leader"
                    ? "Leader"
                    : profile.wantsSponsor
                      ? "Attendee · Sponsor"
                      : "Attendee"
                }
              />
              <Row label="Clean date" value={profile.cleanSince ?? "Not set"} />
            </dl>
            <p className="mt-3 text-sm text-muted">
              Your journal, milestone notes, and exact clean date are private to you.{" "}
              <Link to="/terms" className="text-primary underline-offset-4 hover:underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link to="/privacy" className="text-primary underline-offset-4 hover:underline">
                Privacy Policy
              </Link>{" "}
              explain the rest of what we store.
            </p>
          </>
        ) : (
          <p className="mt-4 text-sm text-muted">
            Signed in as {user.primaryEmail ?? "a member"}.{" "}
            <Link to="/" className="text-primary underline-offset-4 hover:underline">
              Go to the meetings
            </Link>
            .
          </p>
        )}

        <BlockedMembers />
        <DeleteAccount />
      </main>
    </div>
  );
}

function BlockedMembers() {
  const [rows, setRows] = useState<{ userId: string; displayName: string }[] | null>(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let cancelled = false;
    listBlocked()
      .then((blocked) => {
        if (!cancelled) setRows(blocked);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function unblock(userId: string) {
    setBusy(userId);
    void unblockMember({ data: { userId } })
      .then(() => setRows((current) => current?.filter((row) => row.userId !== userId) ?? []))
      .finally(() => setBusy(""));
  }

  if (!rows || rows.length === 0) return null;

  return (
    <section className="mt-8 rounded-xl border border-border bg-surface p-5">
      <h2 className="font-display text-2xl text-fg">Blocked members</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Their posts, comments, and chats are hidden from you. Blocking never tells the other person,
        and you can undo it here.
      </p>
      <ul className="mt-3 divide-y divide-border">
        {rows.map((row) => (
          <li key={row.userId} className="flex items-center justify-between gap-3 py-2">
            <span className="truncate text-sm text-fg">{row.displayName}</span>
            <button
              type="button"
              disabled={busy === row.userId}
              onClick={() => unblock(row.userId)}
              className="h-11 shrink-0 rounded-lg border border-border px-4 text-sm font-semibold text-fg disabled:opacity-60"
            >
              Unblock
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlainHeader() {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-4 px-4 py-4">
        <Link to="/" className="font-display text-xl text-fg">
          ALL DAY NA
        </Link>
        <Link to="/" className="text-sm text-muted hover:text-fg">
          Meetings
        </Link>
      </div>
    </header>
  );
}

function DeleteAccount() {
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const ready = confirmation.trim().toUpperCase() === DELETE_ACCOUNT_CONFIRMATION;

  return (
    <section className="mt-10 rounded-xl border border-danger/40 bg-surface p-5">
      <h2 className="font-display text-2xl text-fg">Delete your account</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        This deletes your profile, journal and clean date, milestones, meetings you still have on
        the board, sponsor posts and comments, sign-ups, attendance records, and your sign-in. It
        happens right away and cannot be undone.
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Attendance letters we already emailed stay verifiable from their reference, and copies in
        your email inbox or in other people’s hands are outside our control. Some information may
        remain in backups or records we must keep by law. More detail is on{" "}
        <Link to="/delete-account" className="text-primary underline-offset-4 hover:underline">
          Delete your account
        </Link>
        .
      </p>

      <label className="mt-4 block text-sm text-muted">
        Type <span className="font-mono text-fg">{DELETE_ACCOUNT_CONFIRMATION}</span> to confirm
        <input
          value={confirmation}
          onChange={(event) => {
            setConfirmation(event.target.value);
            setError("");
          }}
          autoComplete="off"
          spellCheck={false}
          className="mt-1 h-12 w-full rounded-lg border border-border bg-bg px-3 font-mono text-fg"
        />
      </label>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <button
        type="button"
        disabled={!ready || pending}
        onClick={() => {
          setPending(true);
          setError("");
          void deleteMyAccount({ data: { confirmation } })
            .then(async (result) => {
              if (!result.ok) {
                setError(result.error);
                setPending(false);
                return;
              }
              // The session row is gone; clear the local cookie and land on the
              // signed-out home page.
              try {
                await signOut("/");
              } catch {
                window.location.assign("/");
              }
            })
            .catch((err: unknown) => {
              setError(
                err instanceof Error ? err.message : "Could not delete your account. Try again.",
              );
              setPending(false);
            });
        }}
        className="mt-4 h-12 w-full rounded-lg bg-danger px-4 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Deleting your account…" : "Delete my account and data"}
      </button>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-right text-sm text-fg">{value}</dd>
    </div>
  );
}
