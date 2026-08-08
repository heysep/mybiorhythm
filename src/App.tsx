import { useEffect, useMemo, useState } from 'react';
import { BannerAd } from './ads/BannerAd';
import { RelatedApps } from './components/RelatedApps';
import { APP_NAME } from './config';
import { AD_GROUP_ID } from './ads/config';
import { bumpInterstitial } from './ads/interstitial';
import { DEEP_LINK, STORAGE_BIRTH, STORAGE_VISIT } from './config';
import {
  CYCLES,
  adviceFor,
  bestWorst,
  buildCurve,
  buildSeries,
  daysSinceBirth,
  daysToPeak,
  isCriticalDay,
  isValidBirth,
  nextTurningPoints,
  overallScore,
  rhythmPercent,
  statusLabel,
  weekOutlook,
  weekdayKo,
  type CycleKey,
} from './core/rhythm';
import { advanceStreak, parseStreak, serializeStreak } from './core/streak';
import { canShowRewarded, showRewarded } from './ads/rewarded';
import { IconCalendar, IconFlame, IconRefresh, IconShare, IconWave } from './components/icons';

const CYCLE_COLOR: Record<CycleKey, string> = {
  physical: '#E0526E',
  emotional: '#3182F6',
  intellectual: '#12A05F',
};

/** 저장된 생년월일이 없을 때 쓰는 기본값 — 빈 화면 대신 바로 결과를 보여주기 위한 값 */
const DEFAULT_BIRTH = '1995-05-15';

function todayIso(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function loadBirth(today: string): string {
  try {
    const v = localStorage.getItem(STORAGE_BIRTH);
    if (typeof v === 'string' && isValidBirth(v, today)) return v;
  } catch {
    /* 손상 저장소 무시 */
  }
  return '';
}

function mdLabel(iso: string): string {
  return `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;
}

/** '8월 12일(수) · 9일 뒤' — 오늘이면 '오늘' */
function dayLabel(iso: string, inDays: number): string {
  if (inDays === 0) return '오늘';
  return `${mdLabel(iso)}(${weekdayKo(iso)}) · ${inDays}일 뒤`;
}

function Chart({ birth, today }: { birth: string; today: string }) {
  const curve = useMemo(() => buildCurve(birth, today, -7, 7, 8), [birth, today]);
  const series = useMemo(() => buildSeries(birth, today), [birth, today]);
  const W = 330;
  const H = 168;
  const PAD_X = 12;
  const TOP = 14;
  const BOTTOM = 30;
  const x = (t: number) => PAD_X + ((t + 7) * (W - PAD_X * 2)) / 14;
  const y = (v: number) => TOP + ((1 - v) * (H - TOP - BOTTOM)) / 2;
  const path = (key: CycleKey) =>
    curve.map((pt, i) => `${i === 0 ? 'M' : 'L'}${x(pt.t).toFixed(1)} ${y(pt[key]).toFixed(1)}`).join(' ');
  const criticalIdx = series.map((pt, i) => ({ pt, i })).filter(({ pt }) => pt.criticals.length > 0);

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="최근 7일부터 앞으로 7일까지의 바이오리듬 그래프">
        {/* 오늘 이후 구간 음영 */}
        <rect x={x(0)} y={TOP} width={W - PAD_X - x(0)} height={H - TOP - BOTTOM} fill="#F4F5FD" />
        {/* 보조선 */}
        {[1, 0.5, -0.5, -1].map((v) => (
          <line key={v} x1={PAD_X} x2={W - PAD_X} y1={y(v)} y2={y(v)} stroke="#EDEFF7" strokeWidth="1" />
        ))}
        <line x1={PAD_X} x2={W - PAD_X} y1={y(0)} y2={y(0)} stroke="#D8DCE5" strokeWidth="1" strokeDasharray="3 3" />
        {/* 오늘 세로선 */}
        <line x1={x(0)} x2={x(0)} y1={TOP} y2={H - BOTTOM} stroke="#A6ADF5" strokeWidth="1.5" />
        {/* 전환일 마커 */}
        {criticalIdx.map(({ pt }) => (
          <circle key={pt.offset} cx={x(pt.offset)} cy={y(0)} r="3.5" fill="#fff" stroke="#B45309" strokeWidth="1.8" />
        ))}
        {CYCLES.map((c) => (
          <path
            key={c.key}
            d={path(c.key)}
            fill="none"
            stroke={CYCLE_COLOR[c.key]}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {/* 오늘 점 */}
        {CYCLES.map((c) => (
          <circle
            key={c.key}
            cx={x(0)}
            cy={y(series[7][c.key])}
            r="3.8"
            fill={CYCLE_COLOR[c.key]}
            stroke="#fff"
            strokeWidth="1.6"
          />
        ))}
        {/* 날짜 라벨 */}
        {[0, 4, 7, 10, 14].map((i) => (
          <text
            key={i}
            x={x(i - 7)}
            y={H - 10}
            textAnchor={i === 0 ? 'start' : i === 14 ? 'end' : 'middle'}
            fontSize="10"
            fontWeight={i === 7 ? 800 : 500}
            fill={i === 7 ? '#4338CA' : '#8B95A9'}
          >
            {i === 7
              ? '오늘'
              : `${Number(series[i].dateIso.slice(5, 7))}.${Number(series[i].dateIso.slice(8, 10))} ${weekdayKo(series[i].dateIso)}`}
          </text>
        ))}
      </svg>
      <div className="legend">
        {CYCLES.map((c) => (
          <span key={c.key} className="legend-item">
            <span className="legend-dot" style={{ background: CYCLE_COLOR[c.key] }} />
            {c.label}
          </span>
        ))}
        <span className="legend-item">
          <span className="legend-dot legend-dot-critical" />
          전환일
        </span>
      </div>
    </div>
  );
}

export function App() {
  const today = todayIso();
  const [saved, setSaved] = useState(() => loadBirth(today));
  const [input, setInput] = useState(() => loadBirth(today) || DEFAULT_BIRTH);
  const [shareMsg, setShareMsg] = useState('');
  const [streak, setStreak] = useState(0);

  const isDefault = saved === '';
  const birth = isValidBirth(input, today) ? input : saved || DEFAULT_BIRTH;
  const invalid = !isValidBirth(input, today);

  // 생년월일을 고르는 즉시 저장 — 다음에 열면 그대로 오늘 값이 보인다.
  // (기본값은 저장하지 않는다. mount 시 저장하면 남의 생일이 '내 값'으로 굳는다)
  const changeBirth = (v: string) => {
    setInput(v);
    if (!isValidBirth(v, today)) return;
    setSaved(v);
    try {
      localStorage.setItem(STORAGE_BIRTH, v);
    } catch {
      /* 저장 실패해도 화면은 동작 */
    }
  };

  // 연속 확인 일수 — 하루 한 번 열 이유를 만든다
  useEffect(() => {
    try {
      const next = advanceStreak(parseStreak(localStorage.getItem(STORAGE_VISIT)), today);
      localStorage.setItem(STORAGE_VISIT, serializeStreak(next));
      setStreak(next.count);
    } catch {
      setStreak(1);
    }
  }, [today]);

  const reset = () => {
    setSaved('');
    setInput(DEFAULT_BIRTH);
    setShareMsg('');
    try {
      localStorage.removeItem(STORAGE_BIRTH);
    } catch {
      /* noop */
    }
  };

  const days = daysSinceBirth(birth, today);
  const score = overallScore(days);
  const hasCritical = CYCLES.some((c) => isCriticalDay(days, c.period));
  const advice = adviceFor(score, hasCritical);
  const outlook = useMemo(() => weekOutlook(birth, today, 7), [birth, today]);
  const { best, worst } = useMemo(() => bestWorst(outlook), [outlook]);

  // 보너스: 세 리듬의 다음 고점·저점·전환일 날짜 (위 화면은 광고 없이 그대로 쓸 수 있다)
  const [bonus, setBonus] = useState(false);
  const [bonusLoading, setBonusLoading] = useState(false);
  const unlockBonus = () => {
    if (bonus || bonusLoading) return;
    setBonusLoading(true);
    showRewarded({ onReward: () => setBonus(true), onClose: () => setBonusLoading(false) });
  };
  const turning = useMemo(
    () => CYCLES.map((c) => ({ cycle: c, tp: nextTurningPoints(birth, today, c.period) })),
    [birth, today],
  );

  const shareText = [
    `오늘의 바이오리듬 (${today})`,
    ...CYCLES.map((c) => {
      const p = rhythmPercent(days, c.period);
      return `${c.label} ${p > 0 ? '+' : ''}${p}%`;
    }),
    `종합 컨디션 ${score}점`,
    `이번 주 최고일 ${mdLabel(best.dateIso)}(${best.weekday})`,
    `나도 확인하기: ${DEEP_LINK}`,
  ].join('\n');

  const share = async () => {
    bumpInterstitial(1);
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ text: shareText });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setShareMsg('공유 문구를 복사했어요.');
    } catch {
      setShareMsg('공유에 실패했어요. 잠시 후 다시 시도해 주세요.');
    }
  };

  return (
    <div className="app">
      <header className="hdr-row">
        <div>
          <h1 className="hdr-title">바이오리듬</h1>
          <p className="hdr-sub">생년월일로 보는 오늘의 신체·감성·지성 리듬</p>
        </div>
        {streak > 1 && (
          <span className="streak" aria-label={`연속 확인 ${streak}일째`}>
            <IconFlame />
            {streak}일째
          </span>
        )}
      </header>

      <div className="panel birth-panel">
        <label className="field">
          <span className="field-label">
            <IconCalendar /> 생년월일
            {isDefault && <span className="chip-default">기본값</span>}
          </span>
          <div className="birth-row">
            <input
              className="field-input"
              type="date"
              value={input}
              min="1900-01-01"
              max={today}
              onChange={(e) => changeBirth(e.target.value)}
              aria-label="생년월일"
            />
            {!isDefault && (
              <button className="btn-icon" onClick={reset} aria-label="생년월일 지우기">
                <IconRefresh />
              </button>
            )}
          </div>
        </label>
        <p className="field-help">
          {invalid
            ? '1900년 이후, 오늘 이전의 날짜를 골라 주세요.'
            : isDefault
              ? '기본값으로 보고 있어요. 생년월일을 고르면 바로 내 리듬으로 바뀌고 저장돼요.'
              : `${birth.replace(/-/g, '.')} 출생 · 태어난 지 ${days.toLocaleString('ko-KR')}일째`}
        </p>
      </div>

      <div className="panel score-panel">
        <div className="score-head">
          <IconWave />
          <span>
            오늘의 종합 컨디션 · {Number(today.slice(5, 7))}월 {Number(today.slice(8, 10))}일 ({weekdayKo(today)})
          </span>
        </div>
        <div className="score-big">{score}점</div>
        <p className="score-advice">{advice}</p>
      </div>

      <div className="panel">
        <h2 className="panel-title">오늘의 리듬</h2>
        {CYCLES.map((c) => {
          const p = rhythmPercent(days, c.period);
          const critical = isCriticalDay(days, c.period);
          const peak = daysToPeak(days, c.period);
          return (
            <div key={c.key} className="rhythm-row">
              <div className="rhythm-top">
                <span className="rhythm-name">
                  <span className="legend-dot" style={{ background: CYCLE_COLOR[c.key] }} />
                  {c.label} <span className="rhythm-period">{c.period}일 주기</span>
                </span>
                <span className="rhythm-pct" style={{ color: CYCLE_COLOR[c.key] }}>
                  {p > 0 ? '+' : ''}
                  {p}%
                </span>
              </div>
              <div className="bar">
                <div className="bar-zero" />
                <div
                  className="bar-fill"
                  style={{
                    background: CYCLE_COLOR[c.key],
                    left: p >= 0 ? '50%' : `${50 + p / 2}%`,
                    width: `${Math.abs(p) / 2}%`,
                  }}
                />
              </div>
              <p className="rhythm-status">
                {statusLabel(p, critical)}
                <span className="rhythm-peak">
                  {peak === 0 ? ' · 오늘이 최고조예요' : ` · 최고조까지 ${peak}일`}
                </span>
              </p>
            </div>
          );
        })}
      </div>

      <div className="panel">
        <h2 className="panel-title">이번 주 전망</h2>
        <p className="outlook-lead">
          가장 좋은 날은 <strong>{best.offset === 0 ? '오늘' : `${mdLabel(best.dateIso)} (${best.weekday})`}</strong>
          , 가장 낮은 날은 <strong>{worst.offset === 0 ? '오늘' : `${mdLabel(worst.dateIso)} (${worst.weekday})`}</strong>
          이에요.
        </p>
        <div className="outlook">
          {outlook.map((d) => {
            const tone = d.offset === best.offset ? 'best' : d.offset === worst.offset ? 'worst' : '';
            return (
              <div key={d.offset} className={`outlook-col${tone === '' ? '' : ` ${tone}`}`}>
                <span className="outlook-score">{d.score}</span>
                <div className="outlook-track">
                  <div className="outlook-bar" style={{ height: `${Math.max(6, d.score)}%` }} />
                </div>
                <span className="outlook-day">{d.offset === 0 ? '오늘' : d.weekday}</span>
              </div>
            );
          })}
        </div>
        <p className="chart-note">
          {hasCritical
            ? '오늘은 리듬이 바뀌는 전환일이 있어요. 큰 결정은 조금 미뤄도 좋아요.'
            : '점수는 세 리듬의 평균이에요. 0에 가까울수록 낮고 100에 가까울수록 높아요.'}
        </p>
      </div>

      <div className="panel">
        <h2 className="panel-title">15일 흐름</h2>
        <Chart birth={birth} today={today} />
        <p className="chart-note">곡선이 0선을 지나는 날은 리듬이 바뀌는 전환일이에요. 오른쪽 음영은 앞으로 올 날이에요.</p>
      </div>

      <button className="btn-primary btn-share" onClick={share}>
        <IconShare /> 오늘 리듬 공유하기
      </button>
      {shareMsg !== '' && <p className="share-msg">{shareMsg}</p>}

      <p className="disclaimer">
        바이오리듬은 과학적으로 검증된 이론이 아니며, 건강·의사결정의 근거가 될 수 없는 재미로 보는 참고용
        콘텐츠예요. 생년월일은 휴대폰에만 저장돼요.
      </p>

      {canShowRewarded() && !bonus && (
        <button className="bonus-cta" onClick={unlockBonus} disabled={bonusLoading}>
          {bonusLoading ? '광고 확인 중' : '광고 보고 다음 고점·저점 날짜 보기'}
        </button>
      )}
      {bonus && (
        <div className="panel">
          <div className="score-head">
            <IconCalendar />
            <span>다음 고점·저점 날짜</span>
          </div>
          {turning.map(({ cycle, tp }) => (
            <div key={cycle.key} className="rhythm-row">
              <div className="rhythm-top">
                <span className="rhythm-name">
                  <span className="legend-dot" style={{ background: CYCLE_COLOR[cycle.key] }} />
                  {cycle.label} <span className="rhythm-period">{cycle.period}일 주기</span>
                </span>
              </div>
              <p className="rhythm-status">고점 {dayLabel(tp.peakIso, tp.peakIn)}</p>
              <p className="rhythm-status">저점 {dayLabel(tp.troughIso, tp.troughIn)}</p>
              <p className="rhythm-status">전환일 {dayLabel(tp.criticalIso, tp.criticalIn)}</p>
            </div>
          ))}
          <p className="chart-note">
            고점은 곡선이 +100%에, 저점은 -100%에 가장 가까워지는 날이고, 전환일은 곡선이 0선을
            지나는 날이에요. 생년월일과 주기만으로 계산한 값이에요.
          </p>
        </div>
      )}

      {/* 컨디션을 챙기는 쪽과 생년월일을 쓰는 쪽으로 각각 이어진다 */}
      <RelatedApps apps={['sleepcycle', 'mannaiclock']} currentAppName={APP_NAME} />

      {/* 배너는 sticky라 마지막에 와야 화면 하단에 붙는다 */}
      <BannerAd adGroupId={AD_GROUP_ID} />
    </div>
  );
}
