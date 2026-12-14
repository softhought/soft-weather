# Tea Gardens Weather — Live Estate Weather & Operations Monitor

A compact, weather-reactive React + Vite dashboard built for monitoring live weather, 24-hour trends, 7-day outlooks, and field operations across tea garden estates.

**Live URL (GitHub Pages):** `https://softhought.github.io/soft-weather/`

---

## Features

- **Live Weather & Forecasts (ECMWF IFS + Best Match):** Powered by [Open-Meteo](https://open-meteo.com/) with silent 10-minute auto-refresh and no API key required.
- **Dual Units Everywhere:** Displays both **°C / °F** for temperatures and **mm / in** for precipitation and ET₀ water loss simultaneously.
- **Tea Estate Operations Panel:** Real-time **Foliar Spraying Window**, **Plucking & Withering**, **Today's Water Balance** (Rain Total, Rain Chance, ET₀ Loss), and **Operational Weather Alerts**.
- **Animated Micro-Stats:** Physics-based wind direction compass, barometric pressure arc gauge, and metric progress bars powered by `motion`.
- **24h Hourly Trend & 7-Day Outlook:** SVG temperature curve with hourly time & degree markers, next-8-hour cards, and 7-day temperature range bars.
- **Supabase Estate Management:** Add, edit, and delete tea estates synced via **Supabase** (`public.estates`) with `localStorage` caching for instant startup.
- **Weather-Reactive Backdrop & TV Mode:** Smoothly zooming tea garden backdrop that adapts to clear, cloudy, foggy, rainy, storm, and night conditions, plus a clutter-free **TV Mode**.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, `motion` (`motion/react`), `lucide-react`
- **Weather API:** Open-Meteo Forecast API (`ecmwf_ifs025,best_match`)
- **Database:** Supabase (`@supabase/supabase-js`)
- **Hosting / CI:** GitHub Pages via GitHub Actions

---

## Project Structure

```text
├── .github/workflows/deploy.yml   # Automated GitHub Pages build & deploy
├── docs/
│   ├── API_DOCUMENTATION.md       # Full Open-Meteo, Advisory & Supabase API reference
│   └── SUPABASE_MIGRATION.md      # Step-by-step guide to migrate to a company Supabase account
├── public/
│   ├── favicon.svg
│   └── tea-garden-backdrop.jpg
├── src/
│   ├── components/
│   │   ├── AddEstateModal.jsx     # Add new tea estate modal
│   │   ├── ManageEstatesModal.jsx # Inline Edit & Delete estates modal
│   │   ├── MetricAnimations.jsx   # WindCompass, PressureGauge, MetricBar, RainDrops
│   │   ├── TempSparkline.jsx      # 24h temperature trend SVG with hourly degree labels
│   │   ├── WeatherBackdrop.jsx    # Weather-reactive tea garden backdrop
│   │   └── WeatherIcon.jsx        # WMO condition icon mapper
│   ├── services/
│   │   ├── openMeteo.js           # Weather fetching, model fallback & tea estate advisories
│   │   └── supabase.js            # Supabase client & CRUD helpers for public.estates
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── index.html
├── package.json
└── vite.config.js
```

---

## Local Development Setup

1. **Install dependencies:**
   ```powershell
   npm install
   ```

2. **Configure environment variables:**  
   Create `.env.local` in the project root (gitignored by `*.local`):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   ```

3. **Start the dev server:**
   ```powershell
   npm run dev
   ```
   To view on your phone over the same Wi-Fi:
   ```powershell
   npm run dev -- --host
   ```

4. **Lint & Production Build:**
   ```powershell
   npm run lint
   npm run build
   ```

---

## Deployment (GitHub Pages)

The workflow in [.github/workflows/deploy.yml](.github/workflows/deploy.yml) automatically builds and deploys `dist/` to GitHub Pages on every push to `main`.

1. Add repository secrets under **GitHub Repo → Settings → Secrets and variables → Actions**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
2. Enable **GitHub Pages** under **Settings → Pages → Source: GitHub Actions**.
3. **Subpath vs. Custom Domain:**  
   - Hosting at `https://<username>.github.io/soft-weather/` uses `base: '/soft-weather/'` in `vite.config.js`.  
   - If switching to a custom domain, change `base` to `'/'` and add `public/CNAME` containing your domain name.

---

## Documentation

- **[API Documentation](docs/API_DOCUMENTATION.md)** — Open-Meteo endpoints, ECMWF model fallback, tea estate advisory thresholds, and Supabase `estates` CRUD reference.
- **[Supabase Migration Guide](docs/SUPABASE_MIGRATION.md)** — Step-by-step tutorial for migrating the database from a personal Supabase account to a company Supabase account.
- **[Visitor & Access Logs Setup](docs/VISIT_LOGS_SETUP.md)** — Setup guide for `public.visit_logs`, the `log-visit` Supabase Edge Function (IP & geo capture), and the protected `/soft-weather/logs` admin viewer.
