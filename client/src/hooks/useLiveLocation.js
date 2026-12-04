import { useCallback, useEffect, useRef, useState } from 'react';
import { useNotifications } from '../context/NotificationContext';

/**
 * Watches device GPS and streams it to the order room over Socket.IO.
 * role: 'rider' emits rider:location, anything else emits customer:location.
 */
export function useLiveLocation({ role = 'customer', orderId, orderKey }) {
  const { socket, connected } = useNotifications();
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState('');
  const watchRef = useRef(null);

  const stop = useCallback(() => {
    if (watchRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    setSharing(false);
  }, []);

  const start = useCallback(() => {
    setError('');
    if (!navigator.geolocation) { setError('This device does not support location sharing.'); return; }
    if (!socket) { setError('Live connection is not ready yet.'); return; }
    if (watchRef.current != null) return;
    const event = role === 'rider' ? 'rider:location' : 'customer:location';
    watchRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        socket.emit(event, role === 'rider'
          ? { orderId, lat: latitude, lng: longitude, accuracy }
          : { orderKey: orderKey || orderId, lat: latitude, lng: longitude, accuracy });
      },
      (err) => { setError(err.message || 'Could not read your location.'); stop(); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    setSharing(true);
  }, [socket, role, orderId, orderKey, stop]);

  useEffect(() => () => stop(), [stop]);

  return { sharing, connected, error, start, stop };
}
