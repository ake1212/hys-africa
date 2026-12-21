-- Phase 3: index the submissions owner column (advisor: unindexed foreign key).
create index submissions_user_idx on public.submissions (user_id);
