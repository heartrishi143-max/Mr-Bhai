import { useEffect, useState } from 'react';
import { settingsApi } from '../api';

let cached = null;
let inFlight = null;
const subscribers = new Set();

function publish(settings) {
  cached = settings || {};
  subscribers.forEach((fn) => fn(cached));
}

/** Push freshly saved admin settings to every open Logo/favicon on the page. */
export function publishSiteSettings(settings) {
  publish(settings);
}

/** Shared, cached public restaurant settings (favicon_url, logo_url, etc.). */
export function useSiteSettings() {
  const [settings, setSettings] = useState(cached || {});

  useEffect(() => {
    subscribers.add(setSettings);
    if (cached) setSettings(cached);
    else if (!inFlight) {
      inFlight = settingsApi.get()
        .then((res) => publish(res?.data || {}))
        .catch(() => { /* keep the built-in branding */ })
        .finally(() => { inFlight = null; });
    }
    return () => subscribers.delete(setSettings);
  }, []);

  return settings;
}
