import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { isReportKind, isReportReason, type ReportKind } from "@/lib/moderation";

/**
 * Member safety: report content, block a member, and (for the moderator) review
 * what came in. Everything here is scoped to the verified session user; the
 * moderator check is server-side only and never trusted from the client.
 */

async function emailFor(userId: string): Promise<string> {
  const sql = await getSql();
  const rows = await sql<{ email: string }>`
    select email from "user" where id = ${userId}
  `;
  return rows[0]?.email?.trim().toLowerCase() ?? "";
}

function moderatorEmails(): string[] {
  return (process.env.MODERATOR_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export async function isModerator(userId: string): Promise<boolean> {
  const allowed = moderatorEmails();
  if (allowed.length === 0) return false;
  return allowed.includes(await emailFor(userId));
}

type Target = { targetUserId: string | null };

/** Confirm the reported thing still exists, and find the member behind it. */
async function resolveTarget(kind: ReportKind, targetId: string): Promise<Target | null> {
  const sql = await getSql();
  if (kind === "sponsor_post") {
    const rows = await sql<{ user_id: string }>`
      select user_id from sponsors where user_id = ${targetId}
    `;
    return rows[0] ? { targetUserId: rows[0].user_id } : null;
  }
  if (kind === "member") {
    const rows = await sql<{ user_id: string }>`
      select user_id from profiles where user_id = ${targetId}
    `;
    return rows[0] ? { targetUserId: rows[0].user_id } : null;
  }
  if (kind === "sponsor_comment") {
    const rows = await sql<{ author_id: string }>`
      select author_id from sponsor_comments where id = ${targetId}
    `;
    return rows[0] ? { targetUserId: rows[0].author_id } : null;
  }
  const rows = await sql<{ user_id: string }>`
    select user_id from room_messages where id = ${targetId}
  `;
  return rows[0] ? { targetUserId: rows[0].user_id } : null;
}

export const reportContent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { kind: string; targetId: string; reason: string; details?: string }) => ({
    kind: String(input?.kind ?? ""),
    targetId: String(input?.targetId ?? "")
      .trim()
      .slice(0, 200),
    reason: String(input?.reason ?? ""),
    details: String(input?.details ?? "")
      .trim()
      .slice(0, 500),
  }))
  .handler(async ({ context, data }) => {
    if (!isReportKind(data.kind)) throw new Error("Choose what you are reporting.");
    if (!data.targetId) throw new Error("That content is no longer here.");
    if (!isReportReason(data.reason)) throw new Error("Choose a reason.");
    const target = await resolveTarget(data.kind, data.targetId);
    if (!target) return { ok: false as const, error: "That content is no longer here." };
    if (target.targetUserId === context.userId) {
      return { ok: false as const, error: "That is your own content." };
    }
    const sql = await getSql();
    const id = crypto.randomUUID();
    await sql`
      insert into reports (id, reporter_id, target_kind, target_id, target_user_id, reason, details)
      values (
        ${id}, ${context.userId}, ${data.kind}, ${data.targetId},
        ${target.targetUserId}, ${data.reason}, ${data.details || null}
      )
      on conflict do nothing
    `;
    return { ok: true as const };
  });

export const blockMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string }) => ({ userId: String(input?.userId ?? "") }))
  .handler(async ({ context, data }) => {
    if (!data.userId) return { ok: false as const, error: "Choose a member." };
    if (data.userId === context.userId) {
      return { ok: false as const, error: "You cannot block yourself." };
    }
    const sql = await getSql();
    const rows = await sql<{ user_id: string }>`
      select user_id from profiles where user_id = ${data.userId}
    `;
    if (!rows[0]) return { ok: false as const, error: "That member is not here." };
    await sql`
      insert into blocks (blocker_id, blocked_id)
      values (${context.userId}, ${data.userId})
      on conflict (blocker_id, blocked_id) do nothing
    `;
    return { ok: true as const };
  });

export const unblockMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string }) => ({ userId: String(input?.userId ?? "") }))
  .handler(async ({ context, data }) => {
    if (!data.userId) return { ok: false as const, error: "Choose a member." };
    const sql = await getSql();
    await sql`
      delete from blocks
      where blocker_id = ${context.userId} and blocked_id = ${data.userId}
    `;
    return { ok: true as const };
  });

export const listBlocked = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await sql<{ user_id: string; display_name: string | null; created_at: string }>`
      select b.blocked_id as user_id, p.display_name, b.created_at::text as created_at
      from blocks b
      left join profiles p on p.user_id = b.blocked_id
      where b.blocker_id = ${context.userId}
      order by b.created_at desc
    `;
    return rows.map((row) => ({
      userId: row.user_id,
      displayName: row.display_name ?? "Member",
      createdAt: row.created_at,
    }));
  });

export const amIModerator = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => ({ moderator: await isModerator(context.userId) }));

export type ReportRow = {
  id: string;
  targetKind: ReportKind;
  targetId: string;
  targetUserId: string | null;
  reason: string;
  details: string;
  reporterName: string;
  targetName: string;
  content: string | null;
  createdAt: string;
};

export const listReports = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<ReportRow[] | null> => {
    if (!(await isModerator(context.userId))) return null;
    const sql = await getSql();
    const rows = await sql<{
      id: string;
      target_kind: string;
      target_id: string;
      target_user_id: string | null;
      reason: string;
      details: string | null;
      reporter_name: string | null;
      target_name: string | null;
      sponsor_note: string | null;
      comment_body: string | null;
      message_body: string | null;
      created_at: string;
    }>`
      select r.id, r.target_kind, r.target_id, r.target_user_id, r.reason, r.details,
             rep.display_name as reporter_name, tgt.display_name as target_name,
             sp.note as sponsor_note, sc.body as comment_body, rm.body as message_body,
             r.created_at::text as created_at
      from reports r
      left join profiles rep on rep.user_id = r.reporter_id
      left join profiles tgt on tgt.user_id = r.target_user_id
      left join sponsors sp on r.target_kind = 'sponsor_post' and sp.user_id = r.target_id
      left join sponsor_comments sc on r.target_kind = 'sponsor_comment' and sc.id = r.target_id
      left join room_messages rm on r.target_kind = 'room_message' and rm.id = r.target_id
      where r.status = 'open'
      order by r.created_at asc
      limit 200
    `;
    return rows.map((row) => ({
      id: row.id,
      targetKind: (isReportKind(row.target_kind) ? row.target_kind : "member") as ReportKind,
      targetId: row.target_id,
      targetUserId: row.target_user_id,
      reason: row.reason,
      details: row.details ?? "",
      reporterName: row.reporter_name ?? "Member",
      targetName: row.target_name ?? "Member",
      content: row.sponsor_note ?? row.comment_body ?? row.message_body ?? null,
      createdAt: row.created_at,
    }));
  });

export const resolveReport = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; action: string }) => ({
    id: String(input?.id ?? ""),
    action:
      input?.action === "remove" ? "remove" : input?.action === "dismiss" ? "dismiss" : "",
  }))
  .handler(async ({ context, data }) => {
    if (!data.id || !data.action) throw new Error("Choose what to do with this report.");
    if (!(await isModerator(context.userId))) throw new Error("Not available.");
    const sql = await getSql();
    const rows = await sql<{ target_kind: string; target_id: string }>`
      select target_kind, target_id from reports
      where id = ${data.id} and status = 'open'
    `;
    const report = rows[0];
    if (!report) return { ok: false as const, error: "That report is already closed." };

    if (data.action === "remove") {
      await sql`
        insert into moderation_removals (target_kind, target_id, removed_by, reason)
        values (${report.target_kind}, ${report.target_id}, ${context.userId}, 'Report upheld')
        on conflict (target_kind, target_id) do nothing
      `;
    }
    await sql`
      update reports set
        status = ${data.action === "remove" ? "removed" : "dismissed"},
        reviewed_at = now(),
        reviewed_by = ${context.userId}
      where id = ${data.id}
    `;
    return { ok: true as const };
  });
