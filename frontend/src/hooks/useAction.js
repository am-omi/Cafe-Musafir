import { useCallback, useState } from 'react';
import { getErrorMessage } from '../api/client';

/** Runs a change on the server and keeps the error message if it fails. */
export function useAction() {
  const [error, setError] = useState('');

  const run = useCallback(async (action, fallbackMessage) => {
    setError('');
    try {
      await action();
      return true;
    } catch (failure) {
      setError(getErrorMessage(failure, fallbackMessage));
      return false;
    }
  }, []);

  return { error, run };
}
