/** Report and block vocabulary shared by the UI and the server functions. */

export const REPORT_REASONS = [
  { id: "harassment", label: "Harassment or threats" },
  { id: "hate", label: "Hate speech" },
  { id: "sexual", label: "Sexual content" },
  { id: "spam", label: "Spam or a scam" },
  { id: "harm", label: "Encouraging harm or drug use" },
  { id: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["id"];

export const REPORT_KINDS = [
  "sponsor_post",
  "sponsor_comment",
  "room_message",
  "member",
] as const;

export type ReportKind = (typeof REPORT_KINDS)[number];

export function isReportKind(value: unknown): value is ReportKind {
  return typeof value === "string" && (REPORT_KINDS as readonly string[]).includes(value);
}

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === "string" && REPORT_REASONS.some((reason) => reason.id === value);
}

export function reasonLabel(reason: string): string {
  return REPORT_REASONS.find((entry) => entry.id === reason)?.label ?? "Reported content";
}

export const REPORT_TARGET_LABEL: Record<ReportKind, string> = {
  sponsor_post: "sponsor post",
  sponsor_comment: "comment",
  room_message: "chat message",
  member: "member",
};

/** How long a report may sit before a person reviews it (shown in the terms). */
export const REPORT_RESPONSE_WINDOW = "24 hours";
