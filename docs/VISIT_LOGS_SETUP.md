# Visitor & Access Logs Setup Guide

This project logs visitor opens (`site_open`) and estate actions (`estate_view`, `estate_add`, `estate_update`, `estate_delete`) to Supabase, with a protected admin page at **`/soft-weather/logs`** (also accessible from the **Logs** button in the top navigation bar).

---

## How It Works

1. **Public Visitors (Write-Only):**
   - When someone opens the dashboard, `recordSiteOpenOnce` sends device, browser, OS, screen resolution, timezone, language, referrer, and selected estate to the **`log-visit`** Supabase Edge Function ([`supabase/functions/log-visit/index.ts`](../supabase/functions/log-visit/index.ts)).
   - The Edge Function captures the visitor's **IP address** and **approximate city/region/country** server-side and writes to `public.visit_logs`.
   - If the Edge Function is not deployed yet, the app automatically falls back to a direct write-only `INSERT` into `public.visit_logs` (client details without server IP).
   - Anonymous (`anon`) visitors can **only `INSERT`** logs—they **cannot `SELECT` or read** any logs.

2. **Admin Viewer (`/soft-weather/logs`):**
   - Opening `/soft-weather/logs` requires signing in with a **Supabase Auth** account (`email` + `password`).
   - Once signed in, admins can search, filter by event, inspect full request/device details, delete entries, and export logs to **CSV**.

---

## Step 1: Create the `visit_logs` Table & RLS Policies

1. Open your **Supabase Dashboard → SQL Editor → New query**.
2. Copy and run the full SQL script from [`supabase/migrations/20261214_visit_logs.sql`](../supabase/migrations/20261214_visit_logs.sql).

---

## Step 2: Create an Admin User & Disable Public Sign-ups

Because RLS allows any `authenticated` Supabase Auth user to read `public.visit_logs`, make sure outsiders cannot register their own accounts:

1. In **Supabase Dashboard → Authentication → Sign In / Providers** (or **Auth Settings**):
   - Turn **Allow new users to sign up** **OFF** (disable public sign-ups).
2. In **Supabase Dashboard → Authentication → Users → Add user → Create new user**:
   - Enter your admin email and password (check **Auto Confirm User**).
3. Use those credentials to sign in on **`/soft-weather/logs`**.

> **Optional extra hardening:** In [`supabase/migrations/20261214_visit_logs.sql`](../supabase/migrations/20261214_visit_logs.sql), you can also replace `using (true)` on the `SELECT` / `DELETE` policies with `using (auth.jwt() ->> 'email' in ('admin@yourcompany.com'))`.

---

## Step 3: Deploy the `log-visit` Edge Function (for IP & Location)

Deploying the Edge Function enables server-side capture of visitor **IP address**, **city**, **region**, and **country**.

### Option A — Using Supabase CLI
```powershell
npm install -g supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase functions deploy log-visit
```

### Option B — Using Supabase Dashboard (No CLI needed)
1. Open **Supabase Dashboard → Edge Functions → Deploy a new function → Via Editor**.
2. Name the function **`log-visit`**.
3. Paste the contents of [`supabase/functions/log-visit/index.ts`](../supabase/functions/log-visit/index.ts) and click **Deploy**.

> `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are automatically injected into Supabase Edge Functions by default.
