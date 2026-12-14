import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { PARTNERS, dealPrefix } from "@/lib/journal-catalog";
import { isModerator } from "@/lib/moderation.functions";

/**
 * Partner deals: the offer cards beside a clean-time milestone. A member claims
 * one when the milestone is reached, and the code we issue is what the partner
 * honours at their counter. Nothing here is public.
 */

export type PartnerDeal = {
  partnerId: string;
  name: string;
  ad: string;
  offer: string;
  days: number;
  /** The member has reached the milestone, so the deal can be claimed. */
  open: boolean;
  /** Issued code, or null until the member claims the deal. */
  code: string | null;
};

export type PartnerDeals = {
  daysClean: number;
  deals: PartnerDeal[];
};

/** No 0/O/1/I, so a code can be read out loud or copied by hand. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeCode(partnerId: string) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
  return `${dealPrefix(partnerId)}-${suffix}`;
}

async function daysCleanFor(userId: string): Promise<number> {
  const sql = await getSql();
  const rows = await sql<{ days: number }>`
    select (current_date - clean_since)::int as days
    from clean_journals
    where user_id = ${userId}
  `;
  const days = Number(rows[0]?.days ?? 0);
  return Number.isFinite(days) ? days : 0;
}

async function loadDeals(userId: string): Promise<PartnerDeals> {
  const sql = await getSql();
  const daysClean = await daysCleanFor(userId);
  const rows = await sql<{ partner_id: string; code: string }>`
    select partner_id, code from partner_redemptions where user_id = ${userId}
  `;
  const codes = new Map(rows.map((row) => [row.partner_id, row.code]));
  return {
    daysClean,
    deals: PARTNERS.map((partner) => ({
      partnerId: partner.id,
      name: partner.name,
      ad: partner.ad,
      offer: partner.offer,
      days: partner.days,
      open: daysClean >= partner.days,
      code: codes.get(partner.id) ?? null,
    })),
  };
}

export const getPartnerDeals = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(({ context }) => loadDeals(context.userId));

export const redeemPartnerDeal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { partnerId: string }) => ({
    partnerId: String(input?.partnerId ?? "")
      .trim()
      .slice(0, 60),
  }))
  .handler(async ({ context, data }) => {
    const partner = PARTNERS.find((item) => item.id === data.partnerId);
    if (!partner) return { ok: false as const, error: "That deal is not on the list." };
    const daysClean = await daysCleanFor(context.userId);
    if (daysClean < partner.days) {
      return { ok: false as const, error: `${partner.name} opens at ${partner.days} days clean.` };
    }
    const sql = await getSql();
    await sql`
      insert into partner_redemptions (id, user_id, partner_id, milestone_days, code)
      values (
        ${crypto.randomUUID()}, ${context.userId}, ${partner.id}, ${partner.days},
        ${makeCode(partner.id)}
      )
      on conflict (user_id, partner_id) do nothing
    `;
    return { ok: true as const, ...(await loadDeals(context.userId)) };
  });

export type PartnerRedemptionSummary = {
  partnerId: string;
  name: string;
  thisMonth: number;
  total: number;
  lastAt: string | null;
};

/** The monthly count a partner is billed on. Moderator only. */
export const listPartnerRedemptions = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PartnerRedemptionSummary[] | null> => {
    if (!(await isModerator(context.userId))) return null;
    const sql = await getSql();
    const rows = await sql<{
      partner_id: string;
      this_month: number;
      total: number;
      last_at: string | null;
    }>`
      select partner_id,
             count(*) filter (where redeemed_at >= date_trunc('month', now()))::int as this_month,
             count(*)::int as total,
             max(redeemed_at)::text as last_at
      from partner_redemptions
      group by partner_id
    `;
    const byPartner = new Map(rows.map((row) => [row.partner_id, row]));
    return PARTNERS.map((partner) => {
      const row = byPartner.get(partner.id);
      return {
        partnerId: partner.id,
        name: partner.name,
        thisMonth: Number(row?.this_month ?? 0),
        total: Number(row?.total ?? 0),
        lastAt: row?.last_at ?? null,
      };
    });
  });
