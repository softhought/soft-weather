# API & Data Documentation

This document details all external APIs, data models, unit conversions, and operational advisory rules used by **Tea Gardens Weather**.

---

## 1. Open-Meteo Weather API (`src/services/openMeteo.js`)

- **Endpoint:** `https://api.open-meteo.com/v1/forecast`
- **Authentication:** None required (free public API; up to ~10,000 requests/day for non-commercial use).
- **Auto-Refresh Interval:** Every **10 minutes** (`REFRESH_INTERVAL_MS = 600000`) silently in the background.

### Request Parameters (`fetchEstateWeather(latitude, longitude, signal)`)

| Parameter | Value | Purpose |
| :--- | :--- | :--- |
| `latitude` | Estate latitude (number) | Target estate GPS latitude |
| `longitude` | Estate longitude (number) | Target estate GPS longitude |
| `timezone` | `auto` | Automatically resolves local timezone (e.g., `Asia/Kolkata`) |
| `forecast_days` | `7` | 7-day daily & hourly horizon |
| `models` | `ecmwf_ifs025,best_match` | Uses **ECMWF IFS 0.25°** as primary model with **Best Match** fallback |

#### `current` Fields
`temperature_2m`, `relative_humidity_2m`, `apparent_temperature`, `is_day`, `precipitation`, `rain`, `weather_code`, `cloud_cover`, `surface_pressure`, `wind_speed_10m`, `wind_direction_10m`, `wind_gusts_10m`

#### `hourly` Fields
`temperature_2m`, `relative_humidity_2m`, `precipitation_probability`, `precipitation`, `weather_code`, `wind_speed_10m`, `uv_index`, `soil_moisture_0_to_1cm`

#### `daily` Fields
`weather_code`, `temperature_2m_max`, `temperature_2m_min`, `sunrise`, `sunset`, `uv_index_max`, `precipitation_sum`, `precipitation_probability_max`, `wind_speed_10m_max`, `et0_fao_evapotranspiration`

### Model Normalization (`pickSeries`)
Because `ecmwf_ifs025` does not emit certain derived indices (such as `uv_index`, `uv_index_max`, and `et0_fao_evapotranspiration`), `fetchEstateWeather` normalizes each hourly and daily series by preferring `*_ecmwf_ifs025` when non-null values exist, and falling back to `*_best_match`.

### Daily Weather Condition Smoothing (`getDailyWeatherInfo`)
Open-Meteo's `daily.weather_code` reflects the most severe WMO code occurring in any single hour of the day. If a light wet code (`51..61` or `80`) occurs with negligible daily totals (`precipitation_sum < 0.5 mm` and `precipitation_probability_max < 20%`), `getDailyWeatherInfo` maps it to **Partly Cloudy** (WMO `2`) to avoid misleading rainy day labels.

---

## 2. Tea Estate Operational Advisories (`src/services/openMeteo.js`)

### Foliar Spraying Window (`getSprayingAdvisory(current, nextHours)`)
Evaluates current wind and rain risk across the next 3 hours:
- **`Do Not Spray` (`avoid`):** `current.precipitation > 0.1 mm`, or next 3h rain sum `> 0.3 mm`, or max next 3h rain probability `>= 50%`, or `wind_speed_10m > 18 km/h`.
- **`Caution` (`caution`):** `wind_speed_10m > 12 km/h` or max next 3h rain probability `>= 25%`.
- **`Good to Spray` (`good`):** Calm winds (`<= 12 km/h`) and dry window ahead.

### Plucking & Withering (`getFieldOperationsAdvisory(current)`)
- **`Wet Leaf Plucking` (`caution`):** `precipitation >= 2 mm`.
- **`High Humidity` (`caution`):** `relative_humidity_2m >= 88%`.
- **`Cold Stress` (`caution`):** `temperature_2m < 6°C`.
- **`Optimal Field Conditions` (`good`):** Otherwise.

### Estate Alerts (`getEstateAlerts(current, nextHours)`)
- **`Thunderstorm / Hail Risk` (`danger`):** Current or next 6h `weather_code >= 95`.
- **`Heavy Rainfall Active` (`warning`):** `precipitation >= 5 mm/h`.
- **`Strong Wind Gusts` (`warning`):** `wind_gusts_10m >= 35 km/h`.
- **`Frost / Cold Alert` (`warning`):** `temperature_2m <= 4°C`.

### Dew Point (`calculateDewPoint(tempC, rh)`)
Computed using the Magnus-Tetens approximation (`a = 17.27`, `b = 237.7`).

---

## 3. Supabase Estates API (`src/services/supabase.js`)

- **Client:** `@supabase/supabase-js` initialized with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- **Table:** `public.estates`

### Table Schema (`public.estates`)

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `text` | `primary key` | Unique slug/ID (e.g. `aibhil`, `estate-173...`) |
| `name` | `text` | `not null` | Display name of the tea estate |
| `region` | `text` | `not null` | Region or tea belt (e.g. `Dooars, West Bengal`) |
| `latitude` | `double precision` | `not null` | GPS latitude |
| `longitude` | `double precision` | `not null` | GPS longitude |
| `elevation` | `text` | nullable | Optional elevation label (e.g. `2,042 m`) |
| `created_at` | `timestamptz` | `default now()` | Creation timestamp used for ordering |

### Service Functions

| Function | Operation | Description |
| :--- | :--- | :--- |
| `fetchEstatesFromSupabase()` | `SELECT` | Fetches all estates ordered by `created_at ASC` |
| `insertEstateToSupabase(estate)` | `INSERT` | Inserts a new estate row and returns the inserted record |
| `updateEstateInSupabase(estate)` | `UPDATE` | Updates `name`, `region`, `latitude`, `longitude`, `elevation` by `id` |
| `deleteEstateFromSupabase(id)` | `DELETE` | Deletes an estate row by `id` |

---

## 4. Dual Unit Conversions (`src/App.jsx`, `src/components/TempSparkline.jsx`)

- **Temperature (`°C / °F`):** `°F = Math.round((°C * 9) / 5 + 32)`
- **Precipitation & ET₀ (`mm / in`):** `in = mm === 0 ? '0' : (mm / 25.4).toFixed(2)`
