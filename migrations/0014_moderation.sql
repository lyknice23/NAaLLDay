-- Member safety: report objectionable content, block another member, and let a
-- moderator remove content. App Store guideline 1.2 requires all three for an
-- app with user-generated content.
--
-- `target_kind` is one of: sponsor_post, sponsor_comment, room_message, member.
-- For sponsor_post and member, `target_id` is the member's user id.

create table if not exists blocks (
  blocker_id text not null,
  blocked_id text not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create index if not exists blocks_blocked_idx on blocks (blocked_id);

create table if not exists reports (
  id text primary key,
  reporter_id text not null,
  target_kind text not null,
  target_id text not null,
  target_user_id text,
  reason text not null,
  details text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text
);

create index if not exists reports_open_idx on reports (status, created_at asc);
create unique index if not exists reports_one_open_per_reporter
  on reports (reporter_id, target_kind, target_id)
  where status = 'open';

-- Content a moderator has taken down. Kept separate from the content tables so
-- the report keeps its evidence, and so a hidden member disappears everywhere.
create table if not exists moderation_removals (
  target_kind text not null,
  target_id text not null,
  removed_by text not null,
  reason text,
  created_at timestamptz not null default now(),
  primary key (target_kind, target_id)
);
