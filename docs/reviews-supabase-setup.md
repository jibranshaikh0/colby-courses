# Student reviews: Supabase setup runbook

Everything in `reviews/backend-supabase.js` is code-complete and dark. Going
live needs an account-owned Supabase project, custom SMTP (Resend) and
Cloudflare Turnstile - all free tier, all set up by the account owner. Never
put the **service_role** key in this repo; the anon key and project URL are
public by design and protected by RLS.

## 1. Create the project

1. supabase.com - New project (free tier). Pick any region near Maine.
2. Settings - API: copy the **Project URL** and the **anon public** key.
3. Paste them into `reviews/config.js` as `SUPABASE_URL` and
   `SUPABASE_ANON_KEY`. Keep `BACKEND = 'mock'` and `REVIEWS_ENABLED = false`
   until step 6.

## 2. Database schema, RLS, triggers, RPC

Run this once in the Supabase SQL editor:

```sql
-- Reviews: one row per user/course/instructor/term.
create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  course_id     text not null,
  instructor_id text,                      -- null = course-level pool
  term          text not null,
  survey_version text not null,
  answers       jsonb not null,
  comment       text not null default '' check (char_length(comment) <= 1500),
  score         numeric(5,3) not null,     -- per-review score, [-1, +1]; NOT NULL so public_stats never averages NULLs
  status        text not null default 'pending'
                check (status in ('pending', 'published', 'hidden', 'deleted')),
  created_at    timestamptz not null default now(),
  unique (user_id, course_id, instructor_id, term)
);

-- Reports: one per reporter/review pair.
create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  review_id   uuid not null references public.reviews (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade
              default auth.uid(),
  created_at  timestamptz not null default now(),
  unique (review_id, reporter_id)
);

alter table public.reviews enable row level security;
alter table public.reports enable row level security;

-- No public SELECT on reviews. Signed-in users insert and read only their own.
create policy reviews_insert_own on public.reviews
  for insert to authenticated with check (auth.uid() = user_id);
create policy reviews_select_own on public.reviews
  for select to authenticated using (auth.uid() = user_id);
-- Reports: insert and read your own rows only; no public select.
create policy reports_insert_own on public.reports
  for insert to authenticated with check (
    auth.uid() = reporter_id
    and not exists (select 1 from public.reviews r
                    where r.id = review_id and r.user_id = auth.uid())
  );
create policy reports_select_own on public.reports
  for select to authenticated using (auth.uid() = reporter_id);

-- First-review pre-moderation: a user's first review starts 'pending';
-- once they have any published review, later ones publish immediately.
create or replace function public.set_review_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.reviews
             where user_id = new.user_id and status = 'published') then
    new.status := 'published';
  else
    new.status := 'pending';
  end if;
  return new;
end $$;
create trigger reviews_status before insert on public.reviews
  for each row execute function public.set_review_status();

-- Report auto-hide: 3 distinct reporters move a published review back to
-- 'pending' for the moderator. A moderator-set 'hidden' is never undone here.
create or replace function public.reports_auto_hide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.reviews r
     set status = 'pending'
   where r.id = new.review_id
     and r.status = 'published'
     and (select count(distinct reporter_id) from public.reports
          where review_id = new.review_id) >= 3;
  return new;
end $$;
create trigger reports_hide after insert on public.reports
  for each row execute function public.reports_auto_hide();

-- Public stats: the ONLY read path for anyone but the author. Count-gated:
-- below 5 published reviews it returns a count only - no scores, no comments,
-- and never a user identifier. Runs SECURITY DEFINER to bypass RLS, returning
-- only this aggregate shape.
create or replace function public.public_stats(course_id text, instructor_id text)
returns json language plpgsql security definer set search_path = public as $$
declare
  n int;
  s numeric;
  c json;
begin
  select count(*), avg(r.score)
    into n, s
    from public.reviews r
   where r.course_id = public_stats.course_id
     and r.instructor_id is not distinct from public_stats.instructor_id
     and r.status = 'published';
  if n < 5 then
    return json_build_object('n', n, 'gated', true, 'score', null, 'comments', '[]'::json);
  end if;
  select coalesce(json_agg(json_build_object(
           'id', r.id, 'term', r.term, 'comment', r.comment)
           order by r.created_at desc), '[]'::json)
    into c
    from public.reviews r
   where r.course_id = public_stats.course_id
     and r.instructor_id is not distinct from public_stats.instructor_id
     and r.status = 'published' and r.comment <> '';
  return json_build_object(
    'n', n, 'gated', false,
    'score', round(s, 3),
    'limited', n < 10,
    'comments', c);
end $$;
grant execute on function public.public_stats(text, text) to anon, authenticated;
```

## 3. Email via Resend (the magic-link codes)

Supabase's built-in mailer is rate-limited for testing only.

1. resend.com - create an account, add and verify a sending domain (or use
   their onboarding domain while testing).
2. Supabase dashboard - Authentication - SMTP: enable custom SMTP, host
   `smtp.resend.com`, port 465, user `resend`, password = Resend API key,
   sender like `reviews@<your-domain>`.
3. Authentication - URL configuration: set the site URL to
   `https://rateamule.me`.
4. Rate limits / Email: enable **email OTP** sign-in (the adapter uses the
   6-digit email OTP: `/auth/v1/otp` + `/auth/v1/verify`).

The @colby.edu restriction is enforced client-side; to enforce it server-side
too, add an auth hook or a check in `set_review_status`/`sign_up` behavior -
left as a launch decision.

## 4. Cloudflare Turnstile (bot check on "send code")

1. Cloudflare dashboard - Turnstile - Add site: hostname `rateamule.me`,
   invisible/managed mode.
2. Supabase dashboard - Authentication - Bot and abuse protection: enable
   captcha, provider Turnstile, paste the **secret key**.
3. Add the site key to the sign-in UI and pass the token as
   `sendCode(email, { captchaToken })` - the adapter already forwards it as
   `captcha_token`. UI wiring is a small follow-up before launch.

## 5. Moderation (owner only, never the anon key)

In the SQL editor:

```sql
-- approve a first review
update public.reviews set status = 'published' where id = '<review-uuid>';
-- remove one from public view
update public.reviews set status = 'hidden' where id = '<review-uuid>';
-- the moderation queue: everything waiting
select id, course_id, term, answers, comment, created_at
  from public.reviews where status = 'pending' order by created_at;
```

## 6. Go live

1. Confirm `SUPABASE_URL` / `SUPABASE_ANON_KEY` (anon only) in `reviews/config.js`.
2. Set `BACKEND = 'supabase'`.
3. Smoke-test on the preview flag first, then set `REVIEWS_ENABLED = true`.
4. Commit and push: main deploys to rateamule.me.

Reminder: the public TEST MODE (`?reviewsTest=1`) and the localhost preview
always use the mock and stay exactly as they are - simulated, browser-local,
clearly labeled.
