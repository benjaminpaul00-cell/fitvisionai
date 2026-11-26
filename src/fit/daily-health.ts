import { useEffect, useState } from 'react';
import { readSleep } from './sleep';
import { readSteps } from './steps';

type DailyHealth = { day: string; steps?: number; sleep?: number };

export function useDailyHealth(day: string, stepsEnabled: boolean, sleepEnabled: boolean) {
  const [data, setData] = useState<DailyHealth>();
  useEffect(() => {
    if (!stepsEnabled && !sleepEnabled) return;
    let active = true;
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const start = new Date(`${day}T00:00:00`);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        const cutoff = new Date(Math.min(Date.now(), end.getTime()));
        if (cutoff <= start) return;
        const [steps, sleep] = await Promise.all([
          stepsEnabled ? readSteps(start, cutoff).catch(() => undefined) : undefined,
          sleepEnabled ? readSleep(start, cutoff).catch(() => undefined) : undefined,
        ]);
        if (active) setData({ day, steps, sleep });
      } finally { loading = false; }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 60_000);
    return () => { active = false; clearInterval(timer); };
  }, [day, stepsEnabled, sleepEnabled]);
  return { steps: stepsEnabled && data?.day === day ? data.steps : undefined, sleep: sleepEnabled && data?.day === day ? data.sleep : undefined };
}
