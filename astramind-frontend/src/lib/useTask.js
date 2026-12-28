import { useCallback, useEffect, useRef, useState } from 'react';

// Runs one async call at a time. Starting a new run or leaving the page cancels the old one.
export function useTask(fn) {
  const [state, setState] = useState({ data: null, error: null, loading: false });
  const ctrl = useRef(null);
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });
  useEffect(() => () => ctrl.current?.abort(), []);

  const run = useCallback(async (...args) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState({ data: null, error: null, loading: true });
    try {
      const data = await fnRef.current(...args, c.signal);
      if (!c.signal.aborted) setState({ data, error: null, loading: false });
      return data;
    } catch (error) {
      if (!c.signal.aborted) setState({ data: null, error, loading: false });
      return undefined;
    }
  }, []);

  const cancel = useCallback(() => {
    ctrl.current?.abort();
    setState({ data: null, error: null, loading: false });
  }, []);

  return { ...state, run, cancel };
}
