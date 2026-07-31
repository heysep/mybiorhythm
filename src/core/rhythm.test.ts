import { describe, expect, it } from 'vitest';
import {
  PHYSICAL_PERIOD,
  EMOTIONAL_PERIOD,
  INTELLECTUAL_PERIOD,
  daysSinceBirth,
  rhythmValue,
  rhythmPercent,
  isCriticalDay,
  overallScore,
  buildSeries,
  isValidBirth,
  statusLabel,
  adviceFor,
} from './rhythm';

describe('daysSinceBirth', () => {
  it('같은 날은 0일', () => {
    expect(daysSinceBirth('2000-01-01', '2000-01-01')).toBe(0);
  });
  it('윤년(2000-02-29)을 포함해 정확히 센다', () => {
    expect(daysSinceBirth('2000-02-28', '2000-03-01')).toBe(2);
    expect(daysSinceBirth('2000-01-01', '2001-01-01')).toBe(366);
  });
  it('연도 경계·수십 년 누적도 정수로 나온다', () => {
    expect(daysSinceBirth('1990-06-15', '1990-06-16')).toBe(1);
    expect(Number.isInteger(daysSinceBirth('1955-03-07', '2026-08-01'))).toBe(true);
  });
});

describe('rhythmValue — 주기 경계', () => {
  it('경과일 0에서 정확히 0', () => {
    expect(rhythmValue(0, PHYSICAL_PERIOD)).toBe(0);
    expect(rhythmValue(0, EMOTIONAL_PERIOD)).toBe(0);
    expect(rhythmValue(0, INTELLECTUAL_PERIOD)).toBe(0);
  });
  it('주기의 배수에서 정확히 0 (부동소수점 잔차 없음)', () => {
    expect(rhythmValue(23, 23)).toBe(0);
    expect(rhythmValue(23 * 1000, 23)).toBe(0);
    expect(rhythmValue(33 * 7, 33)).toBe(0);
  });
  it('짝수 주기 절반(감성 14일)에서 정확히 0', () => {
    expect(rhythmValue(14, EMOTIONAL_PERIOD)).toBe(0);
    expect(rhythmValue(28 + 14, EMOTIONAL_PERIOD)).toBe(0);
  });
  it('1/4 주기에서 최고점 근처(감성 7일 = 정확히 1)', () => {
    expect(rhythmValue(7, EMOTIONAL_PERIOD)).toBeCloseTo(1, 12);
    expect(rhythmValue(21, EMOTIONAL_PERIOD)).toBeCloseTo(-1, 12);
  });
  it('음수 경과일도 방어한다', () => {
    expect(rhythmValue(-5, EMOTIONAL_PERIOD)).toBeCloseTo(rhythmValue(23, EMOTIONAL_PERIOD), 12);
  });
});

describe('rhythmPercent', () => {
  it('-100..100 범위의 정수', () => {
    for (let d = 0; d < 40; d++) {
      const p = rhythmPercent(d, PHYSICAL_PERIOD);
      expect(Number.isInteger(p)).toBe(true);
      expect(p).toBeGreaterThanOrEqual(-100);
      expect(p).toBeLessThanOrEqual(100);
    }
    expect(rhythmPercent(7, EMOTIONAL_PERIOD)).toBe(100);
  });
});

describe('isCriticalDay — 0 교차 검출', () => {
  it('주기 시작일(0, 주기 배수)은 고위험일', () => {
    expect(isCriticalDay(0, PHYSICAL_PERIOD)).toBe(true);
    expect(isCriticalDay(23, PHYSICAL_PERIOD)).toBe(true);
    expect(isCriticalDay(28, EMOTIONAL_PERIOD)).toBe(true);
  });
  it('홀수 주기 절반(23→11.5)은 교차가 속한 11일이 고위험일', () => {
    expect(isCriticalDay(11, PHYSICAL_PERIOD)).toBe(true);
    expect(isCriticalDay(12, PHYSICAL_PERIOD)).toBe(false);
    expect(isCriticalDay(16, INTELLECTUAL_PERIOD)).toBe(true); // 33/2 = 16.5
    expect(isCriticalDay(17, INTELLECTUAL_PERIOD)).toBe(false);
  });
  it('짝수 주기 절반(28→14)은 그날이 고위험일', () => {
    expect(isCriticalDay(14, EMOTIONAL_PERIOD)).toBe(true);
    expect(isCriticalDay(13, EMOTIONAL_PERIOD)).toBe(false);
    expect(isCriticalDay(15, EMOTIONAL_PERIOD)).toBe(false);
  });
  it('한 주기 안의 고위험일은 정확히 2개', () => {
    for (const period of [PHYSICAL_PERIOD, EMOTIONAL_PERIOD, INTELLECTUAL_PERIOD]) {
      const count = Array.from({ length: period }, (_, d) => isCriticalDay(d, period)).filter(Boolean).length;
      expect(count).toBe(2);
    }
  });
});

describe('overallScore', () => {
  it('0..100 범위', () => {
    for (let d = 0; d < 100; d++) {
      const s = overallScore(d);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });
  it('경과일 0(모두 0교차)이면 정확히 50', () => {
    expect(overallScore(0)).toBe(50);
  });
});

describe('buildSeries', () => {
  it('오늘 중심 15일, 오프셋 -7..+7', () => {
    const s = buildSeries('2000-01-01', '2026-08-01');
    expect(s).toHaveLength(15);
    expect(s[0].offset).toBe(-7);
    expect(s[7].offset).toBe(0);
    expect(s[7].dateIso).toBe('2026-08-01');
    expect(s[14].dateIso).toBe('2026-08-08');
  });
  it('생일 당일 시리즈: 오늘 값은 전부 0이고 세 리듬 모두 고위험', () => {
    const s = buildSeries('2026-08-01', '2026-08-01');
    const today = s[7];
    expect(today.physical).toBe(0);
    expect(today.emotional).toBe(0);
    expect(today.intellectual).toBe(0);
    expect(today.criticals).toHaveLength(3);
  });
});

describe('isValidBirth', () => {
  it('형식·실존 날짜·미래 검증', () => {
    expect(isValidBirth('2000-02-29', '2026-08-01')).toBe(true);
    expect(isValidBirth('2001-02-29', '2026-08-01')).toBe(false);
    expect(isValidBirth('2000-13-01', '2026-08-01')).toBe(false);
    expect(isValidBirth('2000-1-1', '2026-08-01')).toBe(false);
    expect(isValidBirth('2027-01-01', '2026-08-01')).toBe(false);
    expect(isValidBirth('2026-08-01', '2026-08-01')).toBe(true);
    expect(isValidBirth('1899-12-31', '2026-08-01')).toBe(false);
  });
});

describe('문구', () => {
  it('상태 문구·조언은 항상 비어있지 않은 문자열', () => {
    for (const p of [-100, -50, 0, 50, 100]) {
      expect(statusLabel(p, false).length).toBeGreaterThan(0);
    }
    expect(statusLabel(0, true)).toContain('전환일');
    for (const s of [0, 45, 60, 80, 100]) {
      expect(adviceFor(s, false).length).toBeGreaterThan(0);
    }
    expect(adviceFor(50, true)).toContain('전환일');
  });
});
