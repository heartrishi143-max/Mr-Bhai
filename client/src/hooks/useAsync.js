import { useCallback, useEffect, useState } from 'react';

/** Loads an API function, stores the full envelope, and exposes reload(). */
export function useAsync(fn, deps = []) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async (...args) => {
    setLoading(true);
    setError('');
    try {
      const res = await fn(...args);
      setResult(res);
      return res;
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.');
      return null;
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { reload(); }, [reload]);

  return { data: result?.data, result, loading, error, reload, setResult };
}
