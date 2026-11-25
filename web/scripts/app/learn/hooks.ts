import { useEffect, useState, useSyncExternalStore } from 'react';
import { loadLesson } from '../../course/lessons';
import type { LessonBody } from '../../course/schema';
import { learningStore, type LearningState } from '../../learning/learning-store';

export function useLearningState(): LearningState {
  return useSyncExternalStore(learningStore.subscribe, learningStore.get, learningStore.get);
}

export function useNow(refreshMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), refreshMs);
    return () => window.clearInterval(timer);
  }, [refreshMs]);
  return now;
}

type Loaded<T> = { key: string; value: T | null; error: boolean };

export function useLessonBodies(ids: string[]): {
  bodies: LessonBody[];
  loading: boolean;
  error: boolean;
} {
  const key = ids.join('|');
  const [loaded, setLoaded] = useState<Loaded<LessonBody[]>>({
    key: '',
    value: null,
    error: false,
  });
  useEffect(() => {
    let active = true;
    const wanted = key ? key.split('|') : [];
    Promise.all(wanted.map((id) => loadLesson(id))).then(
      (bodies) => {
        if (active) {
          setLoaded({
            key,
            value: bodies.filter((body): body is LessonBody => body !== null),
            error: false,
          });
        }
      },
      () => {
        if (active) setLoaded({ key, value: [], error: true });
      },
    );
    return () => {
      active = false;
    };
  }, [key]);
  const current = loaded.key === key;
  return {
    bodies: current ? (loaded.value ?? []) : [],
    loading: !current,
    error: current && loaded.error,
  };
}

export function formatDue(timestamp: number, now: number): string {
  const diff = timestamp - now;
  if (diff <= 0) return '现在';
  const minutes = Math.round(diff / 60_000);
  if (minutes < 60) return `${minutes} 分钟后`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时后`;
  return `${Math.round(hours / 24)} 天后`;
}

export function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp);
}
