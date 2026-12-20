import { useEffect, useState } from 'react';

import { localDate } from '@/lib/dates';
import { onForeground } from '@/lib/foreground';
import { useSettings } from '@/lib/settings';

/** Today's journal day, kept current across the rollover hour and app resumes. */
export function useLocalDate(): string {
  const { rolloverHour } = useSettings();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const interval = setInterval(tick, 60_000);
    const unsubscribe = onForeground(tick);
    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  return localDate(now, rolloverHour);
}
