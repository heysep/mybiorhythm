/**
 * 연속 확인 일수(streak) — 저장소 접근과 계산을 분리한 순수 로직.
 * 형식: `${마지막 방문 YYYY-MM-DD}|${연속일수}`
 */

export interface Streak {
  lastIso: string;
  count: number;
}

const MS_PER_DAY = 86_400_000;

function toUtcMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function parseStreak(raw: string | null): Streak | null {
  if (raw === null) return null;
  const [lastIso, n] = raw.split('|');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastIso ?? '')) return null;
  const count = Number(n);
  if (!Number.isInteger(count) || count < 1) return null;
  return { lastIso, count };
}

export function serializeStreak(s: Streak): string {
  return `${s.lastIso}|${s.count}`;
}

/** 오늘 방문을 반영한 새 streak. 같은 날 재방문은 그대로, 하루 건너뛰면 1로 초기화. */
export function advanceStreak(prev: Streak | null, todayIso: string): Streak {
  if (prev === null) return { lastIso: todayIso, count: 1 };
  const gap = Math.round((toUtcMs(todayIso) - toUtcMs(prev.lastIso)) / MS_PER_DAY);
  if (gap === 0) return prev;
  if (gap === 1) return { lastIso: todayIso, count: prev.count + 1 };
  return { lastIso: todayIso, count: 1 };
}
