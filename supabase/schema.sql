-- 수학 문제 은행 with Claude: Supabase 스키마
-- 사용자별 기록(오늘 문제·추가 문제·오답노트·설정)을 key-value로 저장
create table if not exists public.records (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.records enable row level security;
drop policy if exists "own records" on public.records;
create policy "own records" on public.records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 문제 생성 횟수 기록 (하루 생성 제한용, 서버에서만 접근)
create table if not exists public.gen_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null default 'daily',
  created_at timestamptz not null default now()
);
create index if not exists gen_log_user_time on public.gen_log(user_id, created_at);
alter table public.gen_log enable row level security;
-- 정책 없음 = 앱(anon/로그인 사용자)은 읽기·쓰기 불가, Edge Function(service role)만 접근

-- 이용권: 무료(free)·구독(pro). 사용자는 자기 것 읽기만, 변경은 서버·관리자만
create table if not exists public.entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro')),
  pro_until timestamptz, note text, updated_at timestamptz not null default now()
);
alter table public.entitlements enable row level security;
create policy "read own plan" on public.entitlements for select to authenticated using ((select auth.uid()) = user_id);
