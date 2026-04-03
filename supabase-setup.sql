-- Create goals table (safe for existing tables)
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  uid uuid references auth.users(id) on delete cascade,
  title text not null,
  period text check (period in ('day','week')) not null,
  target int not null default 1,
  progress int not null default 0,
  status text check (status in ('pending','complete')) not null default 'pending',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- Collaboration fields
  is_shared boolean default false,
  shared_with uuid references auth.users(id) on delete set null,
  shared_goal_id uuid -- Links paired goals together
);

-- Add missing columns to existing goals table if needed
do $$ 
begin
  if not exists (select 1 from information_schema.columns where table_name = 'goals' and column_name = 'is_shared') then
    alter table public.goals add column is_shared boolean default false;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'goals' and column_name = 'shared_with') then
    alter table public.goals add column shared_with uuid references auth.users(id) on delete set null;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'goals' and column_name = 'shared_goal_id') then
    alter table public.goals add column shared_goal_id uuid;
  end if;
end $$;

-- Create tasks table (safe for existing tables)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  uid uuid references auth.users(id) on delete cascade,
  description text not null,
  category text not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration int not null, -- duration in minutes
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Create buddy connections table (safe for existing tables)
create table if not exists public.buddy_connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid references auth.users(id) on delete cascade,
  receiver_id uuid references auth.users(id) on delete cascade,
  status text check (status in ('pending', 'accepted', 'declined')) default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(requester_id, receiver_id)
);

-- Create shared streaks table (safe for existing tables)
create table if not exists public.shared_streaks (
  id uuid primary key default gen_random_uuid(),
  user1_id uuid references auth.users(id) on delete cascade,
  user2_id uuid references auth.users(id) on delete cascade,
  goal_title text not null,
  user1_progress int default 0,
  user2_progress int default 0,
  current_streak int default 0,
  longest_streak int default 0,
  last_completed_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user1_id, user2_id, goal_title)
);

-- Create activity feed table (safe for existing tables)
create table if not exists public.activity_feed (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  type text not null, -- goal_completed, streak_broken, buddy_joined, etc.
  content jsonb, -- flexible data for different activity types
  created_at timestamptz not null default now()
);

-- Create users profile table for sync (safe for existing tables)
create table if not exists public.user_profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  display_name text,
  photo_url text,
  email text,
  last_sync timestamptz default now(),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (safe to run multiple times)
alter table public.goals enable row level security;
alter table public.tasks enable row level security;
-- Enable Row Level Security (safe to run multiple times)
alter table public.goals enable row level security;
alter table public.tasks enable row level security;
alter table public.buddy_connections enable row level security;
alter table public.shared_streaks enable row level security;
alter table public.activity_feed enable row level security;
alter table public.user_profiles enable row level security;

-- Create RLS policies (safe to run multiple times with IF NOT EXISTS)
do $$ 
begin
  if not exists (select 1 from pg_policies where tablename = 'goals' and policyname = 'User owns goal') then
    execute 'create policy "User owns goal" on public.goals for all using (auth.uid() = uid) with check (auth.uid() = uid)';
  end if;
  
  if not exists (select 1 from pg_policies where tablename = 'goals' and policyname = 'User can see shared goals') then
    execute 'create policy "User can see shared goals" on public.goals for select using (auth.uid() = uid OR auth.uid() = shared_with)';
  end if;
  
  if not exists (select 1 from pg_policies where tablename = 'tasks' and policyname = 'User owns task') then
    execute 'create policy "User owns task" on public.tasks for all using (auth.uid() = uid) with check (auth.uid() = uid)';
  end if;
  
  if not exists (select 1 from pg_policies where tablename = 'buddy_connections' and policyname = 'User can manage their buddy connections') then
    execute 'create policy "User can manage their buddy connections" on public.buddy_connections for all using (auth.uid() = requester_id OR auth.uid() = receiver_id) with check (auth.uid() = requester_id OR auth.uid() = receiver_id)';
  end if;
  
  if not exists (select 1 from pg_policies where tablename = 'shared_streaks' and policyname = 'User can see shared streaks') then
    execute 'create policy "User can see shared streaks" on public.shared_streaks for all using (auth.uid() = user1_id OR auth.uid() = user2_id) with check (auth.uid() = user1_id OR auth.uid() = user2_id)';
  end if;
  
  if not exists (select 1 from pg_policies where tablename = 'activity_feed' and policyname = 'User can see activity feed') then
    execute 'create policy "User can see activity feed" on public.activity_feed for all using (auth.uid() = user_id) with check (auth.uid() = user_id)';
  end if;
  
  if not exists (select 1 from pg_policies where tablename = 'user_profiles' and policyname = 'User owns profile') then
    execute 'create policy "User owns profile" on public.user_profiles for all using (auth.uid() = id) with check (auth.uid() = id)';
  end if;
end $$;

-- Function to handle user creation (safe to run multiple times)
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.user_profiles (id, display_name, photo_url, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    new.email
  )
  on conflict (id) do update set
    display_name = coalesce(excluded.display_name, user_profiles.display_name),
    photo_url = coalesce(excluded.photo_url, user_profiles.photo_url),
    email = excluded.email;
  return new;
end;
$$ language plpgsql security definer;

-- Trigger for new user signup (safe to run multiple times)
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Also create profiles for existing users who don't have them
insert into public.user_profiles (id, display_name, photo_url, email)
select 
  au.id,
  coalesce(au.raw_user_meta_data->>'full_name', split_part(au.email, '@', 1)),
  au.raw_user_meta_data->>'avatar_url',
  au.email
from auth.users au
left join public.user_profiles up on au.id = up.id
where up.id is null
on conflict (id) do nothing;
