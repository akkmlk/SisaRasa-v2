import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

export function useApi(path, { auth = false } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    if (!path) { setState({ data: null, error: null, loading: false }); return undefined; }
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path, { auth })
      .then((data) => live && setState({ data, error: null, loading: false }))
      .catch((error) => live && setState({ data: null, error, loading: false }));
    return () => { live = false; };
  }, [path, auth, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
