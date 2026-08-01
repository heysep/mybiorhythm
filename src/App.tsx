import { useMemo, useState } from 'react';
import { BannerAd } from './ads/BannerAd';
import { AD_GROUP_ID } from './ads/config';
import { bumpInterstitial } from './ads/interstitial';
import { DEEP_LINK, STORAGE_BIRTH } from './config';
import {
  CYCLES,
  adviceFor,
  buildSeries,
  daysSinceBirth,
  isCriticalDay,
  isValidBirth,
  overallScore,
  rhythmPercent,
  statusLabel,
  type CycleKey,
} from './core/rhythm';
import { IconCalendar, IconRefresh, IconShare, IconWave } from './components/icons';

const CYCLE_COLOR: Record<CycleKey, string> = {
  physical: '#E0526E',
  emotional: '#3182F6',
  intellectual: '#12A05F',
};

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

function Chart({ birth, today }: { birth: string; today: string }) {
  const series = useMemo(() => buildSeries(birth, today), [birth, today]);
  const W = 330;
  const H = 150;
  const PAD_X = 10;
  const TOP = 12;
  const BOTTOM = 26;
  const x = (i: number) => PAD_X + (i * (W - PAD_X * 2)) / 14;
  const y = (v: number) => TOP + ((1 - v) * (H - TOP - BOTTOM)) / 2;
  const path = (key: CycleKey) =>
    series.map((pt, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(pt[key]).toFixed(1)}`).join(' ');
  const criticalIdx = series
    .map((pt, i) => ({ i, n: pt.criticals.length }))
    .filter((p) => p.n > 0);

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="최근 15일 바이오리듬 그래프">
        {/* 0선 */}
        <line x1={PAD_X} x2={W - PAD_X} y1={y(0)} y2={y(0)} stroke="#D8DCE5" strokeWidth="1" strokeDasharray="3 3" />
        {/* 오늘 세로선 */}
        <line x1={x(7)} x2={x(7)} y1={TOP} y2={H - BOTTOM} stroke="#C7CBFB" strokeWidth="1.5" />
        {/* 고위험일 마커 */}
        {criticalIdx.map(({ i }) => (
          <circle key={i} cx={x(i)} cy={y(0)} r="3.5" fill="#fff" stroke="#B45309" strokeWidth="1.8" />
        ))}
        {CYCLES.map((c) => (
          <path key={c.key} d={path(c.key)} fill="none" stroke={CYCLE_COLOR[c.key]} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {/* 오늘 점 */}
        {CYCLES.map((c) => (
          <circle key={c.key} cx={x(7)} cy={y(series[7][c.key])} r="3.6" fill={CYCLE_COLOR[c.key]} stroke="#fff" strokeWidth="1.5" />
        ))}
        {/* 날짜 라벨 */}
        {[0, 7, 14].map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === 14 ? 'end' : 'middle'} fontSize="10" fill="#8B95A9">
            {i === 7 ? '오늘' : series[i].dateIso.slice(5).replace('-', '.')}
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
  const [birth, setBirth] = useState(() => loadBirth(today));
  const [input, setInput] = useState(birth);
  const [error, setError] = useState('');
  const [shareMsg, setShareMsg] = useState('');

  const submit = () => {
    bumpInterstitial(2);
    if (!isValidBirth(input, today)) {
      setError('1900년 이후, 오늘 이전의 생년월일을 선택해 주세요.');
      return;
    }
    setError('');
    setBirth(input);
    try {
      localStorage.setItem(STORAGE_BIRTH, input);
    } catch {
      /* 저장 실패해도 화면은 동작 */
    }
  };

  const reset = () => {
    setBirth('');
    setInput('');
    setShareMsg('');
    try {
      localStorage.removeItem(STORAGE_BIRTH);
    } catch {
      /* noop */
    }
  };

  if (birth === '') {
    return (
      <div className="app">
        <header>
          <h1 className="hdr-title">바이오리듬</h1>
          <p className="hdr-sub">생년월일로 오늘의 신체·감성·지성 리듬을 확인해 보세요.</p>
        </header>
        <div className="panel">
          <label className="field">
            <span className="field-label">
              <IconCalendar /> 생년월일
            </span>
            <input
              className="field-input"
              type="date"
              value={input}
              min="1900-01-01"
              max={today}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>
          {error !== '' && <p className="error-msg">{error}</p>}
          <button className="btn-primary" onClick={submit}>
            리듬 확인하기
          </button>
        </div>
        <p className="disclaimer">
          바이오리듬은 과학적으로 검증된 이론이 아니며, 재미로 보는 참고용 콘텐츠예요. 생년월일은 휴대폰에만
          저장되고 외부로 전송되지 않아요.
        </p>
      </div>
    );
  }

  const days = daysSinceBirth(birth, today);
  const score = overallScore(days);
  const hasCritical = CYCLES.some((c) => isCriticalDay(days, c.period));
  const advice = adviceFor(score, hasCritical);
  const shareText = [
    `오늘의 바이오리듬 (${today})`,
    ...CYCLES.map((c) => {
      const p = rhythmPercent(days, c.period);
      return `${c.label} ${p > 0 ? '+' : ''}${p}%`;
    }),
    `종합 컨디션 ${score}점`,
    `나도 확인하기: ${DEEP_LINK}`,
  ].join('\n');

  const share = async () => {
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
          <p className="hdr-sub">
            {birth.replace(/-/g, '.')} 출생 · 오늘 {today.slice(5).replace('-', '.')}
          </p>
        </div>
        <button className="btn-icon" onClick={reset} aria-label="생년월일 다시 입력">
          <IconRefresh />
        </button>
      </header>

      <div className="panel score-panel">
        <div className="score-head">
          <IconWave />
          <span>오늘의 종합 컨디션</span>
        </div>
        <div className="score-big">{score}점</div>
        <p className="score-advice">{advice}</p>
      </div>

      <div className="panel">
        <h2 className="panel-title">오늘의 리듬</h2>
        {CYCLES.map((c) => {
          const p = rhythmPercent(days, c.period);
          const critical = isCriticalDay(days, c.period);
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
              <p className="rhythm-status">{statusLabel(p, critical)}</p>
            </div>
          );
        })}
      </div>

      <div className="panel">
        <h2 className="panel-title">15일 흐름</h2>
        <Chart birth={birth} today={today} />
        <p className="chart-note">곡선이 0선을 지나는 날은 리듬이 바뀌는 전환일이에요.</p>
      </div>

      <button className="btn-primary btn-share" onClick={share}>
        <IconShare /> 오늘 리듬 공유하기
      </button>
      {shareMsg !== '' && <p className="share-msg">{shareMsg}</p>}

      <BannerAd adGroupId={AD_GROUP_ID} />

      <p className="disclaimer">
        바이오리듬은 과학적으로 검증된 이론이 아니며, 건강·의사결정의 근거가 될 수 없는 재미로 보는 참고용
        콘텐츠예요. 생년월일은 휴대폰에만 저장돼요.
      </p>
    </div>
  );
}
