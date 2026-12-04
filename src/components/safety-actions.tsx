import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { REPORT_REASONS, type ReportKind } from "@/lib/moderation";
import { blockMember, reportContent } from "@/lib/moderation.functions";

type SafetyActionsProps = {
  kind: ReportKind;
  targetId: string;
  name: string;
  /** The member behind the content. Enables Block when present. */
  userId?: string;
  compact?: boolean;
  onBlocked?: () => void;
};

/**
 * One small "Report" control that opens a dialog with the reasons, optional
 * details, and a block action for the member behind the content.
 */
export function SafetyActions({
  kind,
  targetId,
  name,
  userId,
  compact,
  onBlocked,
}: SafetyActionsProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState<"report" | "block" | null>(null);
  const [sent, setSent] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");

  function reset() {
    setReason("");
    setDetails("");
    setSent(false);
    setBlocked(false);
    setError("");
    setBusy(null);
  }

  function sendReport() {
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setBusy("report");
    setError("");
    void reportContent({ data: { kind, targetId, reason, details } })
      .then((result) => {
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setSent(true);
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Could not send your report."),
      )
      .finally(() => setBusy(null));
  }

  function block() {
    if (!userId) return;
    setBusy("block");
    setError("");
    void blockMember({ data: { userId } })
      .then((result) => {
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setBlocked(true);
        onBlocked?.();
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Could not block this member."),
      )
      .finally(() => setBusy(null));
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={
            compact
              ? "text-xs text-muted underline-offset-4 hover:text-fg hover:underline"
              : "text-sm text-muted underline-offset-4 hover:text-fg hover:underline"
          }
        >
          Report
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-surface p-5 shadow-xl">
          <Dialog.Title className="font-display text-2xl leading-tight text-fg">
            Report {name}
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm leading-relaxed text-muted">
            A person reviews every report within 24 hours. You can also block this member so their
            posts, comments, and chats stop showing up for you.
          </Dialog.Description>

          {sent ? (
            <p className="mt-4 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-fg">
              Report sent. We will look at it within 24 hours.
            </p>
          ) : (
            <fieldset className="mt-4 space-y-2" disabled={busy !== null}>
              <legend className="text-sm font-semibold text-fg">What is wrong?</legend>
              {REPORT_REASONS.map((entry) => (
                <label
                  key={entry.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-fg has-[:checked]:border-primary"
                >
                  <input
                    type="radio"
                    name={`report-reason-${targetId}`}
                    value={entry.id}
                    checked={reason === entry.id}
                    onChange={() => setReason(entry.id)}
                  />
                  {entry.label}
                </label>
              ))}
              <label className="mt-2 block text-sm text-muted">
                Anything else we should know? (optional)
                <textarea
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                  rows={3}
                  maxLength={500}
                  className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-fg"
                />
              </label>
            </fieldset>
          )}

          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {!sent && (
              <button
                type="button"
                onClick={sendReport}
                disabled={busy !== null || !reason}
                className="h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg disabled:opacity-60"
              >
                {busy === "report" ? "Sending…" : "Send report"}
              </button>
            )}
            <Dialog.Close asChild>
              <button
                type="button"
                className="h-11 rounded-lg border border-border px-4 text-sm font-semibold text-fg"
              >
                Close
              </button>
            </Dialog.Close>
          </div>

          {userId && (
            <div className="mt-4 border-t border-border pt-3">
              {blocked ? (
                <p className="text-sm text-muted">
                  You blocked {name}. Their posts, comments, and chats stay hidden until you unblock
                  them in Account settings.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={block}
                  disabled={busy !== null}
                  className="h-11 rounded-lg border border-danger px-4 text-sm font-semibold text-danger disabled:opacity-60"
                >
                  {busy === "block" ? "Blocking…" : `Block ${name}`}
                </button>
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
