/**
 * The current time, moving on every `everyMs` milliseconds, for anything that changes as time passes rather than
 * when data changes: check-in opening, or "in the last minute" running out.
 */
import { useEffect, useState } from 'react';

export function useNow(everyMs: number): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);

  return now;
}
