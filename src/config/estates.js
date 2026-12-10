/**
 * Tea Garden Estates Configuration
 * Add or update estates here with their exact GPS coordinates.
 */
export const DEFAULT_ESTATES = [
  {
    id: 'kolkata-verify',
    name: 'Kolkata',
    region: 'West Bengal, India',
    latitude: 22.5726,
    longitude: 88.3639,
    elevation: '9 m',
  },
  {
    id: 'darjeeling-hills',
    name: 'Darjeeling',
    region: 'Darjeeling, West Bengal',
    latitude: 27.041,
    longitude: 88.2663,
    elevation: '2,042 m',
  },
];

export const REFRESH_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes silent auto-refresh
