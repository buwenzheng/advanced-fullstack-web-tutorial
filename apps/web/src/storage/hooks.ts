import { useEffect, useState } from 'react';
import { loadLearningSnapshot, subscribeStorage, type LearningSnapshot } from './db';

const EMPTY_SNAPSHOT: LearningSnapshot = {
  progress: [],
  drafts: [],
  reviews: [],
  attempts: [],
  notes: [],
  adrs: [],
};

export function useLearningSnapshot(): { snapshot: LearningSnapshot; loading: boolean } {
  const [snapshot, setSnapshot] = useState<LearningSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const next = await loadLearningSnapshot();
        if (active) {
          setSnapshot(next);
          setLoading(false);
        }
      } catch {
        if (active) setLoading(false);
      }
    };
    void refresh();
    const unsub = subscribeStorage(() => {
      void refresh();
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  return { snapshot, loading };
}

export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}
