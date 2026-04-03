# Study + Music Dashboard (Supabase + Offline-First)

## ✅ Working Features
- **Google Authentication** via Supabase
- **Offline-first Goals** stored in IndexedDB
- **Real-time Sync** between local and Supabase
- **Auto-sync** on app focus and network restore
- **Manual sync button** with status indicators
- **Responsive UI** with completion tracking

## Setup
1. Copy `.env.example` to `.env.local` and fill values from your Supabase project settings (Project URL & anon public key).
2. Install dependencies:
```powershell
npm install
```
3. Run dev server:
```powershell
npm run dev
```

## Env Variables
```
VITE_SUPABASE_URL=your-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## Database Setup (Complete)
The SQL in `supabase-setup.sql` creates:
- `goals` table with RLS policies
- `user_profiles` table for sync tracking
- Auto-profile creation trigger

### goals table (initial)
```sql
create table public.goals (
  id uuid primary key,
  uid uuid references auth.users(id) on delete cascade,
  title text not null,
  period text check (period in ('day','week')) not null,
  target int not null default 1,
  progress int not null default 0,
  status text check (status in ('pending','complete')) not null default 'pending',
  updated_at timestamptz not null default now()
);

alter table public.goals enable row level security;

create policy "User owns goal" on public.goals
for all using (auth.uid() = uid) with check (auth.uid() = uid);
```

### Minimal Architecture
- Supabase: Auth + persistence of canonical records.
- Dexie (IndexedDB): Local cache & optimistic writes.
- Sync Layer: To build (scan dirty goals, push, pull changes by updated_at > lastSync).

### Directory Layout
```
src/
  auth/        (Auth context & guards)
  db/          (Dexie schemas & sync utilities)
  features/    (Feature folders: goals, pomodoro, etc.)
```

### Roadmap (Short)
- [ ] Implement sync service
- [ ] Add offline indicator & manual sync button
- [ ] Add Pomodoro feature skeleton
- [ ] Add activity log derivation

---
MIT License
