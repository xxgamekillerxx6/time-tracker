import { useEffect, useRef } from 'react';

/**
 * Calls `onChange` whenever your time changes in another tab or on another device.
 * It's also called after every (re)connect, to catch up on what happened while offline.
 */
export function useLive(onChange: () => void) {
  // Always call the newest callback, without reconnecting every time the page re-renders.
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    let socket: WebSocket;
    let retry: ReturnType<typeof setTimeout>;
    let stopped = false;

    function connect() {
      // Same host as the page, so the session cookie goes along. Caddy forwards /api/* to the API.
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
      socket = new WebSocket(`${protocol}://${location.host}/api/live`);
      socket.onmessage = () => latest.current(); // "ready" after connecting, "changed" later
      // Dropped (API restart, laptop asleep, network gone)? Try again in a few seconds.
      socket.onclose = () => {
        if (!stopped) retry = setTimeout(connect, 3000);
      };
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket.close();
    };
  }, []);
}
