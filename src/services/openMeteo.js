const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

const WMO_CODES = {
  0: { label: 'Clear Sky', icon: 'sun' },
  1: { label: 'Mainly Clear', icon: 'sun-cloud' },
  2: { label: 'Partly Cloudy', icon: 'sun-cloud' },
  3: { label: 'Overcast', icon: 'cloud' },
  45: { label: 'Fog', icon: 'fog' },
  48: { label: 'Depositing Rime Fog', icon: 'fog' },
  51: { label: 'Light Drizzle', icon: 'drizzle' },
  53: { label: 'Moderate Drizzle', icon: 'drizzle' },
  55: { label: 'Dense Drizzle', icon: 'drizzle' },
  56: { label: 'Freezing Drizzle', icon: 'drizzle' },
  57: { label: 'Dense Freezing Drizzle', icon: 'drizzle' },
  61: { label: 'Slight Rain', icon: 'rain' },
  63: { label: 'Moderate Rain', icon: 'rain' },
  65: { label: 'Heavy Rain', icon: 'heavy-rain' },
  66: { label: 'Freezing Rain', icon: 'rain' },
  67: { label: 'Heavy Freezing Rain', icon: 'heavy-rain' },
  71: { label: 'Slight Snow', icon: 'snow' },
  73: { label: 'Moderate Snow', icon: 'snow' },
  75: { label: 'Heavy Snow', icon: 'snow' },
  77: { label: 'Snow Grains', icon: 'snow' },
  80: { label: 'Slight Rain Showers', icon: 'rain' },
  81: { label: 'Moderate Rain Showers', icon: 'rain' },
  82: { label: 'Violent Rain Showers', icon: 'heavy-rain' },
  85: { label: 'Slight Snow Showers', icon: 'snow' },
  86: { label: 'Heavy Snow Showers', icon: 'snow' },
  95: { label: 'Thunderstorm', icon: 'storm' },
  96: { label: 'Thunderstorm with Slight Hail', icon: 'storm' },
  99: { label: 'Thunderstorm with Heavy Hail', icon: 'storm' },
};

export function getWeatherInfo(code, isDay = 1) {
  const entry = WMO_CODES[code] || { label: 'Unknown', icon: 'cloud' };
  if (!isDay && entry.icon === 'sun') {
    return { ...entry, icon: 'moon' };
  }
  if (!isDay && entry.icon === 'sun-cloud') {
    return { ...entry, icon: 'moon-cloud' };
  }
  return entry;
}

export function getWindDirectionLabel(deg) {
  if (deg === null || deg === undefined) return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export function getWeatherScene(code, isDay = 1) {
  if (code >= 95) return { id: 'storm', label: 'Thunderstorm' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { id: 'rain', label: 'Rainy' };
  }
  if (code === 45 || code === 48) return { id: 'fog', label: 'Foggy' };
  if (code === 2 || code === 3) return { id: 'cloudy', label: 'Cloudy' };
  if (!isDay) return { id: 'night', label: 'Clear Night' };
  return { id: 'clear', label: 'Clear Sky' };
}

export function calculateDewPoint(tempC, rh) {
  if (tempC === undefined || rh === undefined || rh <= 0) return null;
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * tempC) / (b + tempC) + Math.log(rh / 100);
  return (b * alpha) / (a - alpha);
}

export function getWindScaleLabel(kmh) {
  if (kmh < 2) return 'Calm';
  if (kmh < 12) return 'Light Breeze';
  if (kmh < 20) return 'Gentle Breeze';
  if (kmh < 29) return 'Moderate Breeze';
  if (kmh < 39) return 'Fresh Breeze';
  return 'Strong Wind';
}

export function getUvLabel(uv) {
  if (uv === undefined || uv === null) return '—';
  if (uv < 3) return 'Low';
  if (uv < 6) return 'Moderate';
  if (uv < 8) return 'High';
  return 'Very High';
}

export function formatDaylightDuration(sunriseIso, sunsetIso) {
  if (!sunriseIso || !sunsetIso) return null;
  const diffMs = new Date(sunsetIso).getTime() - new Date(sunriseIso).getTime();
  if (diffMs <= 0) return null;
  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.round((diffMs % 3600000) / 60000);
  return `${hrs}h ${mins}m daylight`;
}

/**
 * Fetch live current, 48h hourly, and 7-day daily weather from Open-Meteo.
 * No API key required.
 */
export async function fetchEstateWeather(latitude, longitude, signal) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: 'auto',
    forecast_days: '7',
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'rain',
      'weather_code',
      'cloud_cover',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'uv_index',
      'soil_moisture_0_to_1cm',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'et0_fao_evapotranspiration',
    ].join(','),
  });

  const response = await fetch(`${OPEN_METEO_URL}?${params.toString()}`, {
    signal,
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo returned HTTP ${response.status}`);
  }

  return response.json();
}

/**
 * Evaluate spraying suitability for tea gardens using wind & next 3h rain risk.
 */
export function getSprayingAdvisory(current, nextHours) {
  const wind = current.wind_speed_10m ?? 0;
  const currentRain = current.precipitation ?? 0;
  const maxNextRainProb = Math.max(
    0,
    ...nextHours.slice(0, 3).map((h) => h.precipitation_probability ?? 0)
  );
  const nextRainSum = nextHours
    .slice(0, 3)
    .reduce((acc, h) => acc + (h.precipitation ?? 0), 0);

  if (currentRain > 0.1 || nextRainSum > 0.3 || maxNextRainProb >= 50) {
    return {
      status: 'avoid',
      label: 'Do Not Spray',
      reason: `Rain expected (${maxNextRainProb}% chance in next 3h)`,
    };
  }
  if (wind > 18) {
    return {
      status: 'avoid',
      label: 'Do Not Spray',
      reason: `High wind drift risk (${Math.round(wind)} km/h)`,
    };
  }
  if (wind > 12 || maxNextRainProb >= 25) {
    return {
      status: 'caution',
      label: 'Caution',
      reason: `Moderate wind (${Math.round(wind)} km/h) or light rain risk (${maxNextRainProb}%)`,
    };
  }
  return {
    status: 'good',
    label: 'Good to Spray',
    reason: `Calm winds (${Math.round(wind)} km/h) & dry window ahead`,
  };
}

/**
 * Evaluate field plucking & factory withering conditions.
 */
export function getFieldOperationsAdvisory(current) {
  const humidity = current.relative_humidity_2m ?? 0;
  const rain = current.precipitation ?? 0;
  const temp = current.temperature_2m ?? 0;

  if (rain >= 2) {
    return {
      status: 'caution',
      label: 'Wet Leaf Plucking',
      reason: `Active rain (${rain} mm) — expect higher surface moisture in withering troughs`,
    };
  }
  if (humidity >= 88) {
    return {
      status: 'caution',
      label: 'High Humidity',
      reason: `${humidity}% RH — slower natural withering; monitor trough airflow`,
    };
  }
  if (temp < 6) {
    return {
      status: 'caution',
      label: 'Cold Stress',
      reason: `Low temperature (${Math.round(temp)}°C) — slow flush growth`,
    };
  }
  return {
    status: 'good',
    label: 'Optimal Field Conditions',
    reason: `${Math.round(temp)}°C & ${humidity}% RH — favorable for plucking and withering`,
  };
}

/**
 * Generate operational weather alerts for the estate.
 */
export function getEstateAlerts(current, nextHours) {
  const alerts = [];
  const gusts = current.wind_gusts_10m ?? 0;
  const rain = current.precipitation ?? 0;
  const temp = current.temperature_2m ?? 0;
  const nextStorm = nextHours.slice(0, 6).some((h) => (h.weather_code ?? 0) >= 95);

  if (nextStorm || (current.weather_code ?? 0) >= 95) {
    alerts.push({
      level: 'danger',
      title: 'Thunderstorm / Hail Risk',
      detail: 'Storm cells detected in current or next 6h forecast. Protect exposed pluckers.',
    });
  }
  if (rain >= 5) {
    alerts.push({
      level: 'warning',
      title: 'Heavy Rainfall Active',
      detail: `Current rainfall is ${rain} mm/h. Check hillside drainage and road access.`,
    });
  }
  if (gusts >= 35) {
    alerts.push({
      level: 'warning',
      title: 'Strong Wind Gusts',
      detail: `Gusts up to ${Math.round(gusts)} km/h. Pause foliar spraying and check shade trees.`,
    });
  }
  if (temp <= 4) {
    alerts.push({
      level: 'warning',
      title: 'Frost / Cold Advisory',
      detail: `Temperature dropped to ${Math.round(temp)}°C. Monitor low-lying sections.`,
    });
  }

  return alerts;
}
