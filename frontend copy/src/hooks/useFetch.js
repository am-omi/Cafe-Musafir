import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client';

/**
 * Loads data when the component mounts and whenever `fetcher` changes.
 * Pass a stable function: one defined outside the component or from useCallback.
 */
export function useFetch(fetcher, fallbackMessage) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    fetcher()
      .then((data) => {
        if (active) setState({ data, error: '', loading: false });
      })
      .catch((error) => {
        if (active) {
          setState((current) => ({ ...current, error: getErrorMessage(error, fallbackMessage), loading: false }));
        }
      });
    return () => { active = false; };
  }, [fetcher, fallbackMessage, version]);

  const reload = useCallback(() => {
    setState((current) => ({ ...current, loading: true }));
    setVersion((current) => current + 1);
  }, []);

  return { ...state, reload };
}
