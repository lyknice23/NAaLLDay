import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";

/** The word a member must type to confirm an irreversible account deletion. */
export const DELETE_ACCOUNT_CONFIRMATION = "DELETE";

/**
 * Permanently delete the signed-in member's account and everything attached to
 * it. Nothing here trusts a client-supplied id — the owner is the verified
 * session user.
 *
 * Kept on purpose: attendance-verification requests already issued. A letter in
 * someone's hands has to stay verifiable at `/verify/<reference>`; those rows are
 * snapshots, not live profile data. See the privacy policy, section 6.
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { confirmation?: string }) => {
    const confirmation = String(input?.confirmation ?? "")
      .trim()
      .toUpperCase();
    if (confirmation !== DELETE_ACCOUNT_CONFIRMATION) {
      throw new Error(`Type ${DELETE_ACCOUNT_CONFIRMATION} to confirm.`);
    }
    return { confirmation };
  })
  .handler(async ({ context }) => {
    const sql = await getSql();
    const userId = context.userId;

    const existing = await sql<{ id: string }>`
      select id from "user" where id = ${userId}
    `;
    if (!existing[0]) {
      return { ok: false as const, error: "That account no longer exists." };
    }

    // Meetings this member still leads on the board, and the live-room rows
    // hanging off them. Older meetings stay so other members keep their
    // attendance history and any letters already generated from it.
    const onBoard = sql`
      select id from meetings
      where leader_id = ${userId}
        and coalesce(ends_at, starts_at + interval '1 hour') > now() - interval '1 hour'
    `;
    const onBoardIds = (await onBoard).map((row) => String((row as { id: string }).id));
    for (const meetingId of onBoardIds) {
      await sql`delete from room_messages where meeting_id = ${meetingId}`;
      await sql`delete from room_presence where meeting_id = ${meetingId}`;
      await sql`delete from room_joins where meeting_id = ${meetingId}`;
      await sql`delete from rtc_signals where meeting_id = ${meetingId}`;
      await sql`delete from meeting_signups where meeting_id = ${meetingId}`;
      await sql`delete from meeting_attendance where meeting_id = ${meetingId}`;
      await sql`delete from notifications where href = ${`/room/${meetingId}`}`;
    }
    for (const meetingId of onBoardIds) {
      await sql`delete from meetings where id = ${meetingId} and leader_id = ${userId}`;
    }

    // Community and sponsor surfaces: their own post, comments they wrote, and
    // comments left on their post, plus any private sponsor connections.
    await sql`
      delete from sponsor_comments
      where author_id = ${userId} or sponsor_user_id = ${userId}
    `;
    await sql`
      delete from sponsor_chats
      where sponsor_id = ${userId} or seeker_id = ${userId}
    `;
    await sql`delete from sponsors where user_id = ${userId}`;

    // Private recovery data.
    await sql`delete from journal_entries where user_id = ${userId}`;
    await sql`delete from shared_achievements where user_id = ${userId}`;
    await sql`delete from clean_journals where user_id = ${userId}`;

    // Participation records.
    await sql`delete from room_messages where user_id = ${userId}`;
    await sql`delete from room_presence where user_id = ${userId}`;
    await sql`delete from room_joins where user_id = ${userId}`;
    await sql`delete from rtc_signals where from_id = ${userId} or to_id = ${userId}`;
    await sql`delete from meeting_signups where user_id = ${userId}`;
    await sql`delete from meeting_attendance where user_id = ${userId}`;
    await sql`delete from notifications where user_id = ${userId}`;

    // Onboarding: consents, pending email codes, and the profile row.
    await sql`delete from user_consents where user_id = ${userId}`;
    await sql`delete from email_verification_codes where user_id = ${userId}`;
    await sql`delete from profiles where user_id = ${userId}`;

    // Identity last. Better Auth's session/account rows cascade from "user", but
    // clear them explicitly so this stays correct if the FK is ever relaxed.
    await sql`delete from session where "userId" = ${userId}`;
    await sql`delete from account where "userId" = ${userId}`;
    await sql`delete from "user" where id = ${userId}`;

    return { ok: true as const };
  });
