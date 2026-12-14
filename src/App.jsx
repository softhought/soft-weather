import { useEffect, useState, useCallback, useMemo } from 'react';
import softhoughtLogo from './assets/softhought-logo.png';
import {
  RefreshCw,
  Plus,
  Maximize2,
  Minimize2,
  Droplets,
  Wind,
  CloudRain,
  Gauge,
  Sun,
  Sprout,
  AlertTriangle,
  MapPin,
  SlidersHorizontal,
  ScrollText,
} from 'lucide-react';
import {
  fetchEstateWeather,
  getWeatherInfo,
  getDailyWeatherInfo,
  getWindDirectionLabel,
  getWeatherScene,
  calculateDewPoint,
  getWindScaleLabel,
  getUvLabel,
  formatDaylightDuration,
  getSprayingAdvisory,
  getFieldOperationsAdvisory,
  getEstateAlerts,
} from './services/openMeteo';
import {
  isSupabaseConfigured,
  fetchEstatesFromSupabase,
  insertEstateToSupabase,
  updateEstateInSupabase,
  deleteEstateFromSupabase,
} from './services/supabase';
import { recordSiteOpenOnce, recordVisitEvent } from './services/visitLogs';
import WeatherIcon from './components/WeatherIcon';
import AddEstateModal from './components/AddEstateModal';
import ManageEstatesModal from './components/ManageEstatesModal';
import WeatherBackdrop from './components/WeatherBackdrop';
import TempSparkline from './components/TempSparkline';
import LogsPage from './components/LogsPage';
import {
  MetricCard,
  WindCompass,
  PressureGauge,
  MetricBar,
  RainDrops,
} from './components/MetricAnimations';

const STORAGE_KEY = 'tea_garden_estates_cache_v1';
const REFRESH_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes silent auto-refresh

function toFahrenheit(celsius) {
  return Math.round((celsius * 9) / 5 + 32);
}

function formatTempBoth(celsius) {
  return `${Math.round(celsius)}°C / ${toFahrenheit(celsius)}°F`;
}

function formatRainBoth(mm) {
  if (mm === null || mm === undefined) return '—';
  const inches = mm === 0 ? '0' : (mm / 25.4).toFixed(2);
  return `${mm} mm / ${inches} in`;
}

function formatLiveClock(date) {
  const dayDate = date.toLocaleDateString([], {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const time = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return `${dayDate} • ${time}`;
}

function formatHour(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

function formatDay(iso, index) {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  return new Date(iso).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

const BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '');

function getRouteFromLocation() {
  if (typeof window === 'undefined') return 'weather';
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return pathname === `${BASE_PATH.toLowerCase()}/logs` ? 'logs' : 'weather';
}

export default function App() {
  const [route, setRoute] = useState(getRouteFromLocation);
  const [estates, setEstates] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const cached = saved ? JSON.parse(saved) : [];
      return Array.isArray(cached) ? cached : [];
    } catch {
      return [];
    }
  });

  const [selectedId, setSelectedId] = useState(() => estates[0]?.id || '');
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [liveClock, setLiveClock] = useState(() => formatLiveClock(new Date()));
  const [showAddModal, setShowAddModal] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [kioskMode, setKioskMode] = useState(false);
  const [sceneOverride, setSceneOverride] = useState('auto');

  const selectedEstate = useMemo(
    () => estates.find((e) => e.id === selectedId) || estates[0],
    [estates, selectedId]
  );

  const loadWeather = useCallback(
    async (isManualOrBackground = false, signal) => {
      if (!selectedEstate) return;
      if (isManualOrBackground) {
        setRefreshing(true);
      }

      try {
        const data = await fetchEstateWeather(
          selectedEstate.latitude,
          selectedEstate.longitude,
          signal
        );
        setError('');
        setWeather(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to fetch weather from Open-Meteo.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedEstate]
  );

  // Initial load & estate switch
  useEffect(() => {
    if (!selectedEstate) return;
    const controller = new AbortController();
    let active = true;

    fetchEstateWeather(selectedEstate.latitude, selectedEstate.longitude, controller.signal)
      .then((data) => {
        if (!active) return;
        setError('');
        setWeather(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return;
        setError(err.message || 'Unable to fetch weather from Open-Meteo.');
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedEstate]);

  // Silent live auto-refresh without page reload
  useEffect(() => {
    const interval = setInterval(() => {
      loadWeather(true);
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadWeather]);

  // Live 1-second clock & date/day display
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveClock(formatLiveClock(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Load estates from Supabase on mount (cached in localStorage for instant render)
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;

    fetchEstatesFromSupabase()
      .then((rows) => {
        if (!active || !Array.isArray(rows) || rows.length === 0) return;
        setEstates(rows);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
        setSelectedId((prev) => (rows.some((r) => r.id === prev) ? prev : rows[0].id));
      })
      .catch((err) => {
        console.warn('Supabase estates fetch failed, using cached list:', err.message);
      });

    return () => {
      active = false;
    };
  }, []);

  // Path navigation (/soft-weather/logs <-> /soft-weather/)
  useEffect(() => {
    const handlePopState = () => setRoute(getRouteFromLocation());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = useCallback((target) => {
    const targetUrl = target === 'logs' ? `${BASE_PATH}/logs` : `${BASE_PATH}/`;
    if (window.location.pathname !== targetUrl) {
      window.history.pushState({}, '', targetUrl);
    }
    setRoute(target);
  }, []);

  // Record site_open once per page load when opening the weather dashboard
  useEffect(() => {
    if (route !== 'weather' || !isSupabaseConfigured) return;

    if (selectedEstate) {
      recordSiteOpenOnce({ estate: selectedEstate });
      return;
    }

    const timer = setTimeout(() => {
      recordSiteOpenOnce({ estate: null });
    }, 1500);

    return () => clearTimeout(timer);
  }, [route, selectedEstate]);

  const handleSelectEstate = (nextId) => {
    setSelectedId(nextId);
    const nextEstate = estates.find((e) => e.id === nextId) || null;
    if (nextEstate) {
      recordVisitEvent('estate_view', { estate: nextEstate });
    }
  };

  const handleAddEstate = (newEstate) => {
    setEstates((prev) => {
      const updated = [...prev, newEstate];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    setSelectedId(newEstate.id);
    recordVisitEvent('estate_add', { estate: newEstate });

    if (isSupabaseConfigured) {
      insertEstateToSupabase(newEstate).catch((err) => {
        console.warn('Failed to save estate to Supabase:', err.message);
      });
    }
  };

  const handleUpdateEstate = (updatedEstate) => {
    setEstates((prev) => {
      const updated = prev.map((e) => (e.id === updatedEstate.id ? { ...e, ...updatedEstate } : e));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    recordVisitEvent('estate_update', { estate: updatedEstate });

    if (isSupabaseConfigured) {
      updateEstateInSupabase(updatedEstate).catch((err) => {
        console.warn('Failed to update estate in Supabase:', err.message);
      });
    }
  };

  const handleDeleteEstate = (id) => {
    const targetEstate = estates.find((e) => e.id === id) || { id, name: id };
    setEstates((prev) => {
      const updated = prev.filter((e) => e.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      if (selectedId === id && updated.length > 0) {
        setSelectedId(updated[0].id);
      }
      return updated;
    });
    recordVisitEvent('estate_delete', { estate: targetEstate });

    if (isSupabaseConfigured) {
      deleteEstateFromSupabase(id).catch((err) => {
        console.warn('Failed to delete estate in Supabase:', err.message);
      });
    }
  };

  // Extract next 24 hours starting from current weather timestamp
  const nextHours = (() => {
    if (!weather?.hourly?.time || !weather?.current?.time) return [];
    const now = new Date(weather.current.time).getTime();
    const items = [];
    for (let i = 0; i < weather.hourly.time.length; i++) {
      const t = new Date(weather.hourly.time[i]).getTime();
      if (t >= now - 30 * 60 * 1000) {
        items.push({
          time: weather.hourly.time[i],
          temp: weather.hourly.temperature_2m[i],
          humidity: weather.hourly.relative_humidity_2m[i],
          precipitation_probability: weather.hourly.precipitation_probability[i],
          precipitation: weather.hourly.precipitation[i],
          weather_code: weather.hourly.weather_code[i],
          wind_speed: weather.hourly.wind_speed_10m[i],
          uv_index: weather.hourly.uv_index[i],
          soil_moisture: weather.hourly.soil_moisture_0_to_1cm?.[i],
        });
      }
      if (items.length >= 24) break;
    }
    return items;
  })();

  const current = weather?.current;
  const daily = weather?.daily;
  const weatherInfo = current ? getWeatherInfo(current.weather_code, current.is_day) : null;
  const autoScene = current ? getWeatherScene(current.weather_code, current.is_day) : { id: 'clear', label: 'Clear Sky' };
  const activeSceneId = sceneOverride === 'auto' ? autoScene.id : sceneOverride;
  const dewPoint = current ? calculateDewPoint(current.temperature_2m, current.relative_humidity_2m) : null;
  const daylightStr = daily?.sunrise?.[0] ? formatDaylightDuration(daily.sunrise[0], daily.sunset[0]) : null;
  const spraying = current ? getSprayingAdvisory(current, nextHours) : null;
  const fieldOps = current ? getFieldOperationsAdvisory(current) : null;
  const alerts = current ? getEstateAlerts(current, nextHours) : [];

  return (
    <>
      <WeatherBackdrop sceneId={activeSceneId} />

      <div className={`app-shell ${route === 'weather' && kioskMode ? 'kiosk-mode' : ''}`}>
      {route === 'logs' ? (
        <LogsPage onBack={() => navigateTo('weather')} />
      ) : (
        <>
      <header className="topbar">
        <div className="brand">
          <div>
            <h1>Tea Gardens Weather</h1>
            <p>Live Estate Weather &amp; Operations Monitor</p>
          </div>
        </div>

        <div className="topbar-controls">
          <div className="live-pill" title="Updates silently every 10 minutes without refreshing the page">
            <span className="pulse-dot" />
            <span>LIVE • {liveClock}</span>
          </div>

          <select
            className="estate-select"
            value={selectedEstate?.id || ''}
            onChange={(e) => handleSelectEstate(e.target.value)}
            aria-label="Select Tea Estate"
          >
            {estates.map((est) => (
              <option key={est.id} value={est.id}>
                {est.name}
              </option>
            ))}
          </select>

          {!kioskMode && (
            <>
              <select
                className="estate-select"
                value={sceneOverride}
                onChange={(e) => setSceneOverride(e.target.value)}
                aria-label="Backdrop Scene"
                title="Backdrop automatically follows live weather, or preview any scene"
              >
                <option value="auto">Scene: Auto ({autoScene.label})</option>
                <option value="clear">Preview: Clear Day</option>
                <option value="cloudy">Preview: Cloudy</option>
                <option value="fog">Preview: Foggy</option>
                <option value="rain">Preview: Rainy</option>
                <option value="storm">Preview: Storm</option>
                <option value="night">Preview: Night</option>
              </select>

              <button type="button" className="btn-secondary" onClick={() => setShowAddModal(true)}>
                <Plus size={16} />
                Add Estate
              </button>

              <button type="button" className="btn-secondary" onClick={() => setShowManageModal(true)}>
                <SlidersHorizontal size={15} />
                Manage
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={() => navigateTo('logs')}
                title="View visitor & access logs (Admin)"
              >
                <ScrollText size={15} />
                Logs
              </button>

              <button
                type="button"
                className="btn-secondary"
                onClick={() => loadWeather(true)}
                disabled={refreshing}
              >
                <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
                {refreshing ? 'Syncing...' : 'Refresh'}
              </button>
            </>
          )}

          <button
            type="button"
            className="btn-secondary"
            onClick={() => setKioskMode((k) => !k)}
            title="Toggle TV / Kiosk View"
          >
            {kioskMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            {kioskMode ? 'Exit TV' : 'TV Mode'}
          </button>
        </div>
      </header>

      {loading && !weather ? (
        <div className="state-box">
          <RefreshCw size={28} className="spin text-emerald" />
          <p>
            {selectedEstate
              ? `Connecting to Open-Meteo for ${selectedEstate.name}...`
              : 'Loading estates from Supabase...'}
          </p>
        </div>
      ) : error && !weather ? (
        <div className="state-box">
          <AlertTriangle size={28} className="text-amber" />
          <p>{error}</p>
          <button
            type="button"
            className="btn-primary"
            style={{ marginTop: 14 }}
            onClick={() => loadWeather(false)}
          >
            Retry Connection
          </button>
        </div>
      ) : (
        weather && (
          <>
            {alerts.length > 0 && (
              <div className="alerts-stack">
                {alerts.map((al, idx) => (
                  <div key={idx} className={`alert-banner ${al.level}`}>
                    <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>{al.title}</strong>
                      <p>{al.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <section key={selectedEstate.id} className="hero-grid animate-in">
              {/* Current Conditions */}
              <div className="card">
                <div className="current-header">
                  <div>
                    <h2 className="estate-title">{selectedEstate.name}</h2>
                    <div className="estate-meta">
                      <span>
                        <MapPin size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        {selectedEstate.region}
                        {(selectedEstate.elevation || weather?.elevation != null) &&
                          ` • Elev: ${selectedEstate.elevation || `${Math.round(weather.elevation)} m`}`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="temp-hero">
                  <div className="temp-main">
                    <WeatherIcon name={weatherInfo.icon} size={56} />
                    <div>
                      <div className="temp-value">
                        {Math.round(current.temperature_2m)}°C
                        <span className="temp-value-alt"> / {toFahrenheit(current.temperature_2m)}°F</span>
                      </div>
                      <div className="temp-sub">
                        {weatherInfo.label} • Feels like {formatTempBoth(current.apparent_temperature)}
                      </div>
                    </div>
                  </div>

                  {daily?.sunrise?.[0] && (
                    <div className="sun-times">
                      <div>Sunrise: {formatHour(daily.sunrise[0])}</div>
                      <div>Sunset: {formatHour(daily.sunset[0])}</div>
                      {daylightStr && <div style={{ opacity: 0.8 }}>{daylightStr}</div>}
                    </div>
                  )}
                </div>

                <div className="metrics-grid">
                  <MetricCard index={0}>
                    <div className="metric-label">
                      <Droplets size={14} /> Humidity
                    </div>
                    <div className="metric-val">{current.relative_humidity_2m}%</div>
                    <div className="metric-hint">
                      Dew pt: {dewPoint !== null ? formatTempBoth(dewPoint) : '—'}
                    </div>
                    <MetricBar value={current.relative_humidity_2m} max={100} color="#38bdf8" />
                  </MetricCard>

                  <MetricCard index={1}>
                    <div className="metric-label">
                      <Wind size={14} /> Wind
                    </div>
                    <div className="metric-row">
                      <div>
                        <div className="metric-val">
                          {Math.round(current.wind_speed_10m)} km/h{' '}
                          {getWindDirectionLabel(current.wind_direction_10m)}
                        </div>
                        <div className="metric-hint">
                          {getWindScaleLabel(current.wind_speed_10m)} • Gusts {Math.round(current.wind_gusts_10m)}
                        </div>
                      </div>
                      <WindCompass
                        directionDeg={current.wind_direction_10m}
                        speedKmh={current.wind_speed_10m}
                      />
                    </div>
                  </MetricCard>

                  <MetricCard index={2}>
                    <div className="metric-label">
                      <CloudRain size={14} /> Precipitation
                      <RainDrops active={current.precipitation > 0 || (nextHours[0]?.precipitation_probability ?? 0) >= 40} />
                    </div>
                    <div className="metric-val">{formatRainBoth(current.precipitation)}</div>
                    <div className="metric-hint">
                      Next hr: {nextHours[0]?.precipitation_probability ?? 0}% • Cloud {current.cloud_cover}%
                    </div>
                    <MetricBar
                      value={nextHours[0]?.precipitation_probability ?? 0}
                      max={100}
                      color="#60a5fa"
                    />
                  </MetricCard>

                  <MetricCard index={3}>
                    <div className="metric-label">
                      <Gauge size={14} /> Pressure
                    </div>
                    <div className="metric-row">
                      <div>
                        <div className="metric-val">{Math.round(current.surface_pressure)} hPa</div>
                        <div className="metric-hint">Station level</div>
                      </div>
                      <PressureGauge pressure={current.surface_pressure} />
                    </div>
                  </MetricCard>

                  <MetricCard index={4}>
                    <div className="metric-label">
                      <Sun size={14} /> UV Index
                    </div>
                    <div className="metric-val">
                      {nextHours[0]?.uv_index !== undefined ? nextHours[0].uv_index.toFixed(1) : '—'}
                    </div>
                    <div className="metric-hint">
                      {getUvLabel(nextHours[0]?.uv_index)} • Max {daily?.uv_index_max?.[0] ?? '—'}
                    </div>
                    <MetricBar
                      value={nextHours[0]?.uv_index ?? 0}
                      max={11}
                      color="linear-gradient(90deg, #34d399, #fbbf24, #f87171)"
                    />
                  </MetricCard>

                  <MetricCard index={5}>
                    <div className="metric-label">
                      <Sprout size={14} /> Soil Moisture
                    </div>
                    <div className="metric-val">
                      {nextHours[0]?.soil_moisture !== undefined
                        ? `${(nextHours[0].soil_moisture * 100).toFixed(0)}%`
                        : '—'}
                    </div>
                    <div className="metric-hint">Top 0–1 cm layer</div>
                    <MetricBar
                      value={(nextHours[0]?.soil_moisture ?? 0) * 100}
                      max={60}
                      color="#34d399"
                    />
                  </MetricCard>

                  <MetricCard index={6}>
                    <div className="metric-label">
                      <Sun size={14} /> Today&apos;s Range
                    </div>
                    <div className="metric-val">
                      {daily
                        ? `${Math.round(daily.temperature_2m_min[0])}° / ${Math.round(daily.temperature_2m_max[0])}°C`
                        : '—'}
                    </div>
                    <div className="metric-hint">
                      {daily
                        ? `${toFahrenheit(daily.temperature_2m_min[0])}° / ${toFahrenheit(daily.temperature_2m_max[0])}°F`
                        : 'Min / Max'}
                    </div>
                  </MetricCard>

                  <MetricCard index={7}>
                    <div className="metric-label">
                      <Droplets size={14} /> Today&apos;s ET₀
                    </div>
                    <div className="metric-val">
                      {daily ? formatRainBoth(daily.et0_fao_evapotranspiration[0]) : '—'}
                    </div>
                    <div className="metric-hint">Crop water loss</div>
                  </MetricCard>
                </div>
              </div>

              {/* Tea Estate Operations */}
              <div className="card">
                <div className="section-heading">
                  <span>Tea Estate Operations</span>
                </div>

                <div className="ops-stack">
                  {spraying && (
                    <div className={`advisory-card ${spraying.status}`}>
                      <div className="advisory-top">
                        <span className="advisory-title">Foliar Spraying Window</span>
                        <span className={`status-badge ${spraying.status}`}>{spraying.label}</span>
                      </div>
                      <p className="advisory-reason">{spraying.reason}</p>
                    </div>
                  )}

                  {fieldOps && (
                    <div className={`advisory-card ${fieldOps.status}`}>
                      <div className="advisory-top">
                        <span className="advisory-title">Plucking &amp; Withering</span>
                        <span className={`status-badge ${fieldOps.status}`}>{fieldOps.label}</span>
                      </div>
                      <p className="advisory-reason">{fieldOps.reason}</p>
                    </div>
                  )}

                  {daily && (
                    <div className="advisory-card">
                      <div className="advisory-top">
                        <span className="advisory-title">Today&apos;s Water Balance</span>
                      </div>
                      <div className="water-grid">
                        <div className="water-stat">
                          <span>Rain Total</span>
                          <strong>{formatRainBoth(daily.precipitation_sum[0])}</strong>
                        </div>
                        <div className="water-stat">
                          <span>Rain Chance</span>
                          <strong>{daily.precipitation_probability_max[0]}%</strong>
                        </div>
                        <div className="water-stat">
                          <span>ET₀ Loss</span>
                          <strong>{formatRainBoth(daily.et0_fao_evapotranspiration[0])}</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Bottom Grid: Hourly & 7-Day Side-by-Side (Zero Scroll for TV) */}
            <div className="bottom-grid">
              <section className="card animate-in delay-1">
                <div className="section-heading">
                  <span>Next 8 Hours &amp; 24h Trend</span>
                </div>
                <TempSparkline hours={nextHours} />
                <div className="hourly-strip">
                  {nextHours.slice(0, 8).map((h) => {
                    const info = getWeatherInfo(h.weather_code, 1);
                    return (
                      <div key={h.time} className="hour-item">
                        <span className="hour-time">{formatHour(h.time)}</span>
                        <WeatherIcon name={info.icon} size={20} />
                        <span className="hour-temp">
                          {Math.round(h.temp)}°C
                        </span>
                        <span className="hour-temp-alt">
                          {toFahrenheit(h.temp)}°F
                        </span>
                        <span className="hour-rain">
                          {h.precipitation_probability}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {daily && (
                <section className="card animate-in delay-2">
                  <div className="section-heading">
                    <span>7-Day Estate Outlook</span>
                  </div>
                  <div className="daily-list">
                    {(() => {
                      const weekMin = Math.min(...daily.temperature_2m_min);
                      const weekMax = Math.max(...daily.temperature_2m_max);
                      const span = Math.max(weekMax - weekMin, 1);

                      return daily.time.map((day, idx) => {
                        const info = getDailyWeatherInfo(
                          daily.weather_code[idx],
                          daily.precipitation_sum[idx],
                          daily.precipitation_probability_max[idx]
                        );
                        const dMin = daily.temperature_2m_min[idx];
                        const dMax = daily.temperature_2m_max[idx];
                        const leftPct = ((dMin - weekMin) / span) * 100;
                        const widthPct = Math.max(((dMax - dMin) / span) * 100, 8);

                        return (
                          <div key={day} className="daily-row">
                            <span className="daily-day">{formatDay(day, idx)}</span>
                            <div className="daily-cond">
                              <WeatherIcon name={info.icon} size={18} />
                              <span>{info.label}</span>
                            </div>
                            <span className="daily-rain">
                              {daily.precipitation_probability_max[idx]}% ({formatRainBoth(daily.precipitation_sum[idx])})
                            </span>
                            <div className="daily-range-wrap">
                              <span className="temp-min">{Math.round(dMin)}°C / {toFahrenheit(dMin)}°F</span>
                              <div className="range-track" aria-hidden="true">
                                <div
                                  className="range-fill"
                                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                />
                              </div>
                              <span className="temp-max">{Math.round(dMax)}°C / {toFahrenheit(dMax)}°F</span>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </section>
              )}
            </div>
          </>
        )
      )}

      {showAddModal && (
        <AddEstateModal onClose={() => setShowAddModal(false)} onAdd={handleAddEstate} />
      )}

      {showManageModal && (
        <ManageEstatesModal
          estates={estates}
          onClose={() => setShowManageModal(false)}
          onUpdate={handleUpdateEstate}
          onDelete={handleDeleteEstate}
        />
      )}
        </>
      )}

      <footer className="footer-note">
        Powered by{' '}
        <a
          href="https://softhought.com/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: 'none' }}
        >
          <img
            src={softhoughtLogo}
            alt="Softhought"
            style={{
              height: '22px',
              verticalAlign: 'middle',
              marginLeft: '4px',
              filter: 'drop-shadow(0 0 4px rgba(255, 255, 255, 0.85)) drop-shadow(0 0 1px rgba(255, 255, 255, 0.95))',
            }}
          />
        </a>
      </footer>
    </div>
    </>
  );
}
