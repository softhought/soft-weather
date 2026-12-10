import {
  Sun,
  Moon,
  CloudSun,
  CloudMoon,
  Cloud,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudLightning,
} from 'lucide-react';

export default function WeatherIcon({ name, size = 24, className = '' }) {
  const props = { size, className, strokeWidth: 1.8 };

  switch (name) {
    case 'sun':
      return <Sun {...props} className={`text-amber ${className}`} />;
    case 'moon':
      return <Moon {...props} className={`text-indigo ${className}`} />;
    case 'sun-cloud':
      return <CloudSun {...props} className={`text-amber ${className}`} />;
    case 'moon-cloud':
      return <CloudMoon {...props} className={`text-indigo ${className}`} />;
    case 'fog':
      return <CloudFog {...props} className={`text-muted ${className}`} />;
    case 'drizzle':
      return <CloudDrizzle {...props} className={`text-sky ${className}`} />;
    case 'rain':
      return <CloudRain {...props} className={`text-sky ${className}`} />;
    case 'heavy-rain':
      return <CloudRainWind {...props} className={`text-blue ${className}`} />;
    case 'snow':
      return <CloudSnow {...props} className={`text-sky ${className}`} />;
    case 'storm':
      return <CloudLightning {...props} className={`text-amber ${className}`} />;
    case 'cloud':
    default:
      return <Cloud {...props} className={`text-muted ${className}`} />;
  }
}
