# Supabase Migration Guide (Personal → Company Account)

This guide explains how to migrate the Tea Gardens Weather Dashboard from a personal Supabase project to a company Supabase organization without losing any saved tea estates.

---

## Overview

The dashboard stores only one table in Supabase: **`public.estates`**.  
Migrating takes ~5 minutes and involves 5 steps:

1. Export existing estates from the current Supabase project.
2. Create a new Supabase project in the company account.
3. Run the `estates` table schema, grants, and RLS policies.
4. Import the exported estates into the new project.
5. Update `.env.local` (local dev) and GitHub Actions Secrets (live deployment).

---

## Step 1: Export Estates from the Current Supabase Project

### Option A — CSV Export (Recommended)
1. Open the **current** Supabase dashboard → **Table Editor** → **`estates`**.
2. Click **Export** → **Export to CSV** and save the file (e.g. `estates_backup.csv`).

### Option B — SQL Export
Open **SQL Editor** in the current project and run:
```sql
select id, name, region, latitude, longitude, elevation, created_at
from public.estates
order by created_at asc;
```
Click **Export** → **Download CSV** (or **Copy**).

---

## Step 2: Create the New Company Supabase Project

1. Sign in to the **company Supabase account** at [supabase.com](https://supabase.com).
2. Select the company **Organization** and click **New Project**.
3. Enter a **Project name** (e.g. `company-tea-weather`), generate a strong **Database password** (store it in the company password manager), and pick the closest **Region** (e.g. **Mumbai `ap-south-1`** for India).
4. Under **Data access**, keep **Enable Data API** checked.
5. Click **Create new project** and wait ~1 minute for provisioning.

---

## Step 3: Create the `estates` Table, Grants & RLS Policies

In the **new** Supabase project, open **SQL Editor → New query**, paste the full script below, and click **Run**:

```sql
-- 1. Create the estates table
create table if not exists public.estates (
  id text primary key,
  name text not null,
  region text not null,
  latitude double precision not null,
  longitude double precision not null,
  elevation text,
  created_at timestamptz default now()
);

-- 2. Grant API schema & table privileges to anon/authenticated roles
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.estates to anon, authenticated;

-- 3. Enable Row Level Security (RLS)
alter table public.estates enable row level security;

-- 4. Create RLS policies for dashboard CRUD
create policy "Allow public read"
  on public.estates for select
  using (true);

create policy "Allow public insert"
  on public.estates for insert
  with check (true);

create policy "Allow public update"
  on public.estates for update
  using (true)
  with check (true);

create policy "Allow public delete"
  on public.estates for delete
  using (true);
```

> **Production hardening note:** If you later want only authenticated company admins to add/edit/delete estates (while keeping the dashboard publicly readable), remove the `"Allow public insert/update/delete"` policies and restrict write policies to `auth.role() = 'authenticated'`, or manage rows directly inside the Supabase Table Editor.

---

## Step 4: Import Your Saved Estates

### Option A — Import CSV via Table Editor
1. In the new project, open **Table Editor → `estates`**.
2. Click **Insert → Import data from CSV** and upload `estates_backup.csv`.
3. Map the columns (`id`, `name`, `region`, `latitude`, `longitude`, `elevation`, `created_at`) and click **Import**.

### Option B — Seed via SQL Editor
```sql
insert into public.estates (id, name, region, latitude, longitude, elevation)
values
  ('kolkata-verify', 'Kolkata', 'West Bengal, India', 22.5726, 88.3639, '9 m'),
  ('darjeeling-hills', 'Darjeeling', 'Darjeeling, West Bengal', 27.041, 88.2663, '2,042 m'),
  ('aibhil', 'Aibhil', 'Dooars, West Bengal', 26.9075859, 88.7862146, null),
  ('gandrapara', 'Gandrapara', 'Dooars, West Bengal', 26.7992, 89.0036, null),
  ('harchurah', 'Harchurah', 'Sonitpur, Assam', 26.773, 92.7606, null)
on conflict (id) do nothing;
```

---

## Step 5: Get the New Credentials & Update the App

In the **new** Supabase project:
1. Go to **Project Settings → API Keys** and copy the **Publishable key** (`sb_publishable_...` or `anon` key).
2. Go to **Project Settings → Data API** and copy the **Project URL** (`https://<new-project-ref>.supabase.co`).

### 5A. Update Local Development (`.env.local`)
Edit `.env.local` in the project root (this file is gitignored and never pushed):
```env
VITE_SUPABASE_URL=https://<new-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<new-publishable-key>
```
Restart `npm run dev` to pick up the new values.

### 5B. Update Live GitHub Pages Deployment
1. Open the GitHub repository → **Settings → Secrets and variables → Actions**.
2. Edit **`VITE_SUPABASE_URL`** and **`VITE_SUPABASE_ANON_KEY`** with the new company Supabase values.
3. Go to **Actions → Deploy to GitHub Pages → Run workflow** to rebuild and publish with the new Supabase project.

> **Security checklist:**
> - **Never** put `sb_secret_...` or the Postgres database password into `.env.local`, frontend code, or GitHub Actions public frontend builds.
> - Once verified on the company account, you can pause or delete the old personal Supabase project.
