/**
 * 바이오리듬 핵심 계산 — 순수 함수만. UI 의존 없음.
 * 값 = sin(2π × 경과일 / 주기), -1..1. 퍼센트는 -100..100.
 */

export const PHYSICAL_PERIOD = 23;
export const EMOTIONAL_PERIOD = 28;
export const INTELLECTUAL_PERIOD = 33;

export const CYCLES = [
  { key: 'physical', label: '신체', period: PHYSICAL_PERIOD },
  { key: 'emotional', label: '감성', period: EMOTIONAL_PERIOD },
  { key: 'intellectual', label: '지성', period: INTELLECTUAL_PERIOD },
] as const;

export type CycleKey = (typeof CYCLES)[number]['key'];

/** 'YYYY-MM-DD' → UTC ms. 시간대·DST 영향 제거를 위해 UTC 고정. */
function toUtcMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

const MS_PER_DAY = 86_400_000;

/** 생일(포함 0일)부터 대상 날짜까지 경과 일수 (정수). */
export function daysSinceBirth(birthIso: string, dateIso: string): number {
  return Math.round((toUtcMs(dateIso) - toUtcMs(birthIso)) / MS_PER_DAY);
}

/** 리듬 값 -1..1 */
export function rhythmValue(days: number, period: number): number {
  const phase = ((days % period) + period) % period; // 음수 방어
  if (phase === 0) return 0; // sin(0)=정확히 0 (부동소수점 잔차 제거)
  if (period % 2 === 0 && phase === period / 2) return 0; // 짝수 주기 절반도 정확히 0
  return Math.sin((2 * Math.PI * phase) / period);
}

/** 리듬 퍼센트 -100..100 (정수) */
export function rhythmPercent(days: number, period: number): number {
  return Math.round(rhythmValue(days, period) * 100);
}

/**
 * 고위험일(critical day): 곡선이 0을 교차하는 지점(경과일 = k×주기/2)이
 * 구간 [d, d+1)에 존재하는 날.
 */
export function isCriticalDay(days: number, period: number): boolean {
  const half = period / 2;
  const k = Math.ceil(days / half);
  const cross = k * half;
  return cross >= days && cross < days + 1;
}

/** 상태 문구 (결정적 단정 금지 — 참고용 표현) */
export function statusLabel(percent: number, critical: boolean): string {
  if (critical) return '전환일이에요';
  if (percent >= 70) return '컨디션이 높은 구간이에요';
  if (percent >= 30) return '무난하게 좋은 흐름이에요';
  if (percent > -30) return '완만한 구간이에요';
  if (percent > -70) return '조금 처질 수 있는 구간이에요';
  return '충전이 필요한 구간이에요';
}

/** 종합 컨디션 점수 0..100 — 세 리듬 평균을 0~100으로 사상 */
export function overallScore(days: number): number {
  const avg =
    (rhythmValue(days, PHYSICAL_PERIOD) +
      rhythmValue(days, EMOTIONAL_PERIOD) +
      rhythmValue(days, INTELLECTUAL_PERIOD)) /
    3;
  return Math.round((avg + 1) * 50);
}

/** 한 줄 조언 — 재미로 보는 참고용 문구 */
export function adviceFor(score: number, hasCritical: boolean): string {
  if (hasCritical) return '전환일에는 큰 결정보다 가벼운 정리를 해보는 것도 좋아요.';
  if (score >= 75) return '기세가 좋은 날이에요. 미뤄둔 일을 시작해 보기 좋아요.';
  if (score >= 55) return '평소 페이스를 유지하기 좋은 날이에요.';
  if (score >= 40) return '무리하지 않는 선에서 차근차근 진행해 보세요.';
  return '오늘은 휴식과 재충전에 시간을 내보는 건 어떨까요.';
}

/** 연속 곡선용 — 소수 경과일 허용(그래프 부드럽게 그리기) */
export function rhythmValueAt(daysFloat: number, period: number): number {
  return Math.sin((2 * Math.PI * daysFloat) / period);
}

export interface CurvePoint {
  /** 오늘 기준 오프셋(소수 가능) */
  t: number;
  physical: number;
  emotional: number;
  intellectual: number;
}

/**
 * 오늘을 0으로 두고 [from, to] 구간을 stepsPerDay 해상도로 샘플링한 곡선.
 * 하루 1점으로 꺾은선을 그리면 사인파가 각져 보여서 보간 대신 실제 값을 더 촘촘히 뽑는다.
 */
export function buildCurve(
  birthIso: string,
  todayIso: string,
  from = -7,
  to = 7,
  stepsPerDay = 6,
): CurvePoint[] {
  const base = daysSinceBirth(birthIso, todayIso);
  const out: CurvePoint[] = [];
  const total = (to - from) * stepsPerDay;
  for (let i = 0; i <= total; i++) {
    const t = from + i / stepsPerDay;
    const d = base + t;
    out.push({
      t,
      physical: rhythmValueAt(d, PHYSICAL_PERIOD),
      emotional: rhythmValueAt(d, EMOTIONAL_PERIOD),
      intellectual: rhythmValueAt(d, INTELLECTUAL_PERIOD),
    });
  }
  return out;
}

const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** 'YYYY-MM-DD' → 한글 요일 한 글자 */
export function weekdayKo(iso: string): string {
  return WEEKDAY_KO[new Date(toUtcMs(iso)).getUTCDay()];
}

export interface OutlookDay {
  offset: number;
  dateIso: string;
  weekday: string;
  score: number;
  criticals: CycleKey[];
}

/** 오늘부터 span일간의 종합 컨디션 전망 */
export function weekOutlook(birthIso: string, todayIso: string, span = 7): OutlookDay[] {
  const base = daysSinceBirth(birthIso, todayIso);
  const out: OutlookDay[] = [];
  for (let offset = 0; offset < span; offset++) {
    const days = base + offset;
    const dateIso = addDaysIso(todayIso, offset);
    out.push({
      offset,
      dateIso,
      weekday: weekdayKo(dateIso),
      score: overallScore(days),
      criticals: CYCLES.filter((c) => isCriticalDay(days, c.period)).map((c) => c.key),
    });
  }
  return out;
}

/** 전망 구간의 최고일·최저일 (동점이면 가까운 날 우선) */
export function bestWorst(days: OutlookDay[]): { best: OutlookDay; worst: OutlookDay } {
  let best = days[0];
  let worst = days[0];
  for (const d of days) {
    if (d.score > best.score) best = d;
    if (d.score < worst.score) worst = d;
  }
  return { best, worst };
}

/** 해당 리듬이 다음으로 최고조(+100 부근)에 닿기까지 남은 일수 (오늘이면 0) */
export function daysToPeak(days: number, period: number): number {
  const peakPhase = Math.round(period / 4);
  const phase = ((days % period) + period) % period;
  return (peakPhase - phase + period) % period;
}

/** 해당 리듬이 다음으로 최저점(-100 부근)에 닿기까지 남은 일수 (오늘이면 0) */
export function daysToTrough(days: number, period: number): number {
  const troughPhase = Math.round((period * 3) / 4);
  const phase = ((days % period) + period) % period;
  return (troughPhase - phase + period) % period;
}

/** 다음 전환일(0선 교차)까지 남은 일수 (오늘이 전환일이면 0) */
export function daysToCritical(days: number, period: number): number {
  for (let i = 0; i <= period; i++) {
    if (isCriticalDay(days + i, period)) return i;
  }
  return 0;
}

export interface TurningPoints {
  peakIn: number;
  peakIso: string;
  troughIn: number;
  troughIso: string;
  criticalIn: number;
  criticalIso: string;
}

/** 한 주기의 다음 고점·저점·전환일을 남은 일수와 날짜로 계산 */
export function nextTurningPoints(
  birthIso: string,
  todayIso: string,
  period: number,
): TurningPoints {
  const days = daysSinceBirth(birthIso, todayIso);
  const peakIn = daysToPeak(days, period);
  const troughIn = daysToTrough(days, period);
  const criticalIn = daysToCritical(days, period);
  return {
    peakIn,
    peakIso: addDaysIso(todayIso, peakIn),
    troughIn,
    troughIso: addDaysIso(todayIso, troughIn),
    criticalIn,
    criticalIso: addDaysIso(todayIso, criticalIn),
  };
}

export interface DayPoint {
  /** 오늘 기준 오프셋 (-7..+7) */
  offset: number;
  dateIso: string;
  physical: number;
  emotional: number;
  intellectual: number;
  criticals: CycleKey[];
}

function addDaysIso(iso: string, delta: number): string {
  const d = new Date(toUtcMs(iso) + delta * MS_PER_DAY);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

/** 오늘을 중심으로 한 15일(-7..+7) 시리즈 */
export function buildSeries(birthIso: string, todayIso: string): DayPoint[] {
  const base = daysSinceBirth(birthIso, todayIso);
  const out: DayPoint[] = [];
  for (let offset = -7; offset <= 7; offset++) {
    const days = base + offset;
    const criticals = CYCLES.filter((c) => isCriticalDay(days, c.period)).map((c) => c.key);
    out.push({
      offset,
      dateIso: addDaysIso(todayIso, offset),
      physical: rhythmValue(days, PHYSICAL_PERIOD),
      emotional: rhythmValue(days, EMOTIONAL_PERIOD),
      intellectual: rhythmValue(days, INTELLECTUAL_PERIOD),
      criticals,
    });
  }
  return out;
}

/** 'YYYY-MM-DD' 형식 + 실존 날짜 + 미래 아님 검증 */
export function isValidBirth(iso: string, todayIso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (y < 1900 || m < 1 || m > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return false;
  return toUtcMs(iso) <= toUtcMs(todayIso);
}
