'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowsClockwise } from '@phosphor-icons/react';

export function AnimatedNumber({
  value,
  suffix = '',
  duration = 550,
}: {
  value: number;
  suffix?: string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(step);
      } else {
        prevRef.current = to;
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <span className="tabular-nums">
      {display.toLocaleString('en-US')}
      {suffix}
    </span>
  );
}

export function LiveSyncControl({
  updatedAt,
  onRefresh,
  refreshing = false,
}: {
  updatedAt: number | string | null;
  onRefresh: () => void;
  refreshing?: boolean;
}) {
  const label = updatedAt
    ? new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date(updatedAt))
    : 'Syncing';

  return (
    <button
      type="button"
      className={'live-sync-btn ' + (refreshing ? 'is-refreshing' : '')}
      onClick={onRefresh}
      title="Refresh live data"
      aria-label="Refresh live data"
    >
      <span className="live-dot" aria-hidden="true" />
      <span className="live-sync-text">{label}</span>
      <ArrowsClockwise size={14} weight="bold" aria-hidden="true" />
    </button>
  );
}

export function GoalProgressRing({
  percent,
  size = 92,
  stroke = 7,
  label = 'goal',
}: {
  percent: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - clamped / 100);

  return (
    <div
      className="svg-goal-ring"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${clamped}% ${label}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          className="svg-ring-track"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          className="svg-ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="svg-ring-center">
        <strong>
          <AnimatedNumber value={clamped} suffix="%" />
        </strong>
        <small>{label}</small>
      </div>
    </div>
  );
}

export type ActivityDay = {
  day: string;
  label: string;
  answered: number;
  correct?: number;
};

export function ActivityChart({
  days,
  target,
}: {
  days: ActivityDay[];
  target: number;
}) {
  const peak = Math.max(target, ...days.map(d => d.answered), 1);
  const targetPct = Math.min(100, Math.round((target / peak) * 100));

  return (
    <div className="ws-activity-wrap">
      <div className="ws-activity-chart" role="list" aria-label="Last 7 days activity">
        {target > 0 && (
          <div
            className="ws-target-line"
            style={{ bottom: `calc(28px + ${targetPct}% * 0.72)` }}
            aria-hidden="true"
          >
            <span>Goal {target}</span>
          </div>
        )}
        {days.map((d, idx) => {
          const heightPct = d.answered ? Math.max(8, Math.round((d.answered / peak) * 100)) : 0;
          const accPct =
            d.answered && d.correct !== undefined
              ? Math.round((d.correct / d.answered) * 100)
              : null;
          return (
            <div
              key={d.day}
              role="listitem"
              className="ws-chart-col"
              title={`${d.day}: ${d.answered} answered${accPct !== null ? ` (${accPct}% accurate)` : ''}`}
            >
              <span className="ws-chart-val">{d.answered}</span>
              <div className="ws-chart-track">
                <div
                  className={'ws-chart-bar ' + (d.answered >= target && target > 0 ? 'is-goal' : '')}
                  style={{
                    height: `${heightPct}%`,
                    transitionDelay: `${idx * 45}ms`,
                  }}
                />
              </div>
              <small className="ws-chart-day">{d.label}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type DistributionItem = {
  label: string;
  count: number;
  hint?: string;
  color?: string;
};

export function DistributionBars({
  items,
  total,
}: {
  items: DistributionItem[];
  total?: number;
}) {
  const denom = total ?? Math.max(...items.map(i => i.count), 1);
  return (
    <div className="ws-dist-list">
      {items.map((item, idx) => {
        const pct = denom > 0 ? Math.min(100, Math.round((item.count / denom) * 100)) : 0;
        return (
          <div className="ws-dist-row" key={item.label}>
            <div className="ws-dist-meta">
              <span className="ws-dist-label">{item.label}</span>
              <span className="ws-dist-count">
                <b>{item.count.toLocaleString('en-US')}</b>
                {item.hint ? <small> · {item.hint}</small> : null}
              </span>
            </div>
            <div className="ws-dist-track" aria-hidden="true">
              <div
                className="ws-dist-fill"
                style={{
                  width: `${item.count > 0 ? Math.max(3, pct) : 0}%`,
                  background: item.color ?? 'var(--brand)',
                  transitionDelay: `${idx * 50}ms`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export type PipelineSegment = {
  label: string;
  count: number;
  color: string;
};

export function StackedPipelineBar({ segments }: { segments: PipelineSegment[] }) {
  const total = Math.max(
    1,
    segments.reduce((acc, s) => acc + s.count, 0)
  );
  const rawTotal = segments.reduce((acc, s) => acc + s.count, 0);

  return (
    <div className="ws-pipeline-wrap">
      <div className="ws-pipeline-bar" role="img" aria-label="Editorial question pipeline breakdown">
        {rawTotal === 0 ? (
          <div className="ws-pipeline-empty" />
        ) : (
          segments.map(s => {
            if (!s.count) return null;
            const width = (s.count / total) * 100;
            return (
              <div
                key={s.label}
                className="ws-pipeline-seg"
                style={{ width: `${width}%`, background: s.color }}
                title={`${s.label}: ${s.count}`}
              />
            );
          })
        )}
      </div>
      <div className="ws-pipeline-legend">
        {segments.map(s => (
          <div className="ws-pipeline-legend-item" key={s.label}>
            <span className="ws-legend-dot" style={{ background: s.color }} aria-hidden="true" />
            <span>{s.label}</span>
            <b>{s.count}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
