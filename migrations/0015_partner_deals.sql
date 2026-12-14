-- Partner deals: a member claims the offer that sits next to a clean-time
-- milestone, and we keep the issued code so a partner can be billed per
-- redemption or per month.
--
-- `partner_id` matches the ids in src/lib/journal-catalog.ts. A code is issued
-- once per member per partner and is never reused.

create table if not exists partner_redemptions (
  id text primary key,
  user_id text not null,
  partner_id text not null,
  milestone_days int not null,
  code text not null,
  redeemed_at timestamptz not null default now()
);

create unique index if not exists partner_redemptions_one_per_member
  on partner_redemptions (user_id, partner_id);

create index if not exists partner_redemptions_month_idx
  on partner_redemptions (partner_id, redeemed_at desc);
