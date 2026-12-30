import { useCallback, useEffect, useState } from 'react';

const POLL_INTERVAL_MS = 60_000;

export function useVersionCheck() {
  const [hasUpdate, setHasUpdate] = useState(false);

  const checkVersion = useCallback(async () => {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { version?: string };
      if (data.version && data.version !== __APP_VERSION__) {
        setHasUpdate(true);
      }
    } catch {
      // Ignore network hiccups during background version check
    }
  }, []);

  useEffect(() => {
    // Wait a moment after load before first check
    const initialTimer = window.setTimeout(() => {
      void checkVersion();
    }, 8_000);

    const interval = window.setInterval(() => {
      void checkVersion();
    }, POLL_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkVersion();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [checkVersion]);

  const reloadPage = useCallback(() => {
    window.location.reload();
  }, []);

  return { hasUpdate, reloadPage };
}
