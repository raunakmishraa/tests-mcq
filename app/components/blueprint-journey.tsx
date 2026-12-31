'use client';

import dynamic from 'next/dynamic';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowsClockwise,
  Brain,
  Footprints,
  HandWaving,
  Medal,
  Pause,
  PersonSimple,
  PersonSimpleRun,
  Play,
  Smiley,
} from '@phosphor-icons/react';
import {
  JOURNEY_STAGES,
  MASCOT_EMOTIONS,
  MASCOT_MOVEMENTS,
  type MascotEmotionId,
  type MascotHairColor,
  type MascotMovementId,
} from './journey-mascot-3d';

const JourneyMascot3D = dynamic(() => import('./journey-mascot-3d'), {
  ssr: false,
  loading: () => (
    <div className="lp-mascot-fallback" aria-label="Loading 3D schoolboy mascot">
      <img
        src="/images/mascot/student.jpg"
        alt="Friendly schoolboy mascot preview"
        className="lp-mascot-fallback-img"
        draggable={false}
      />
    </div>
  ),
});

// Desktop horizontal flow (left -> right converging into the 3D mascot)
const H_CONVERGE_Y = 180;
const H_LANE_YS = [44, 112, 180, 248, 316] as const;

function buildHorizontalPath(startY: number) {
  if (startY === H_CONVERGE_Y) {
    return `M 0 ${startY} L 542 ${H_CONVERGE_Y}`;
  }
  return `M 0 ${startY} L 300 ${startY} C 424 ${startY}, 452 ${H_CONVERGE_Y}, 542 ${H_CONVERGE_Y}`;
}

// Tablet/Mobile vertical flow (top -> bottom converging into the 3D mascot)
const V_CONVERGE_X = 250;
const V_LANE_XS = [50, 150, 250, 350, 450] as const;

function buildVerticalPath(startX: number) {
  if (startX === V_CONVERGE_X) {
    return `M ${startX} 0 L ${V_CONVERGE_X} 92`;
  }
  return `M ${startX} 0 L ${startX} 26 C ${startX} 64, ${V_CONVERGE_X} 62, ${V_CONVERGE_X} 92`;
}

function MovementIcon({ id }: { id: MascotMovementId }) {
  if (id === 'wave') return <HandWaving size={14} weight="bold" />;
  if (id === 'walk') return <Footprints size={14} weight="bold" />;
  if (id === 'jump') return <PersonSimpleRun size={14} weight="bold" />;
  return <PersonSimple size={14} weight="bold" />;
}

function EmotionIcon({ id }: { id: Exclude<MascotEmotionId, 'neutral'> }) {
  if (id === 'joy') return <Smiley size={14} weight="bold" />;
  if (id === 'proud') return <Medal size={14} weight="bold" />;
  return <Brain size={14} weight="bold" />;
}

const ConvergePanel = memo(function ConvergePanel({
  stageIndex,
  hitNonce,
  onSelectStage,
}: {
  stageIndex: number;
  hitNonce: number;
  onSelectStage: (index: number, pauseAuto: boolean) => void;
}) {
  return (
    <div className="lp-converge-col">
      <div className="lp-lane-labels" aria-label="Career path milestones">
        {JOURNEY_STAGES.map((stage, i) => {
          const isActive = i === stageIndex;
          return (
            <button
              key={stage.id}
              type="button"
              className={'lp-lane-btn ' + (isActive ? 'is-active' : '')}
              onClick={() => onSelectStage(i, true)}
            >
              <span
                className="lp-lane-index"
                style={{ color: isActive ? stage.accentHex : undefined }}
              >
                0{i + 1}
              </span>
              <span className="lp-lane-name">{stage.shortLabel}</span>
              <span className="lp-lane-field">{stage.field}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop Horizontal Converging Flow (userSpaceOnUse prevents zero-height gradient bug on center line) */}
      <div className="lp-converge-svg-wrap lp-converge-desktop" aria-hidden="true">
        <svg
          viewBox="0 0 620 360"
          preserveAspectRatio="none"
          className="lp-converge-svg"
        >
          <defs>
            {JOURNEY_STAGES.map(stage => (
              <linearGradient
                key={`h-${stage.id}`}
                id={`lp-lane-grad-h-${stage.id}`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="542"
                y2="0"
              >
                <stop offset="0%" stopColor={stage.accentHex} stopOpacity="0.9" />
                <stop offset="52%" stopColor="#64748b" stopOpacity="0.65" />
                <stop offset="88%" stopColor="#ff4d00" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#ff6a2b" stopOpacity="1" />
              </linearGradient>
            ))}
            <linearGradient
              id="lp-unified-grad-h"
              gradientUnits="userSpaceOnUse"
              x1="542"
              y1="0"
              x2="612"
              y2="0"
            >
              <stop offset="0%" stopColor="#ff4d00" />
              <stop offset="100%" stopColor="#ff7a33" />
            </linearGradient>
          </defs>

          {JOURNEY_STAGES.map((stage, i) => {
            const d = buildHorizontalPath(H_LANE_YS[i]);
            const isActive = i === stageIndex;
            return (
              <g key={`h-lane-${stage.id}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={`url(#lp-lane-grad-h-${stage.id})`}
                  strokeWidth={isActive ? 3.2 : 2}
                  strokeLinecap="round"
                  pathLength={1}
                  className={'lp-converge-path ' + (isActive ? 'is-active' : '')}
                  style={{ transitionDelay: `${i * 60}ms` }}
                />
                {isActive && (
                  <path
                    key={`h-beam-${stage.id}-${hitNonce}`}
                    d={d}
                    fill="none"
                    stroke="#ff4d00"
                    strokeWidth={4.2}
                    strokeLinecap="round"
                    pathLength={1}
                    className="lp-converge-beam"
                  />
                )}
              </g>
            );
          })}

          <path
            d={`M 542 ${H_CONVERGE_Y} L 604 ${H_CONVERGE_Y}`}
            fill="none"
            stroke="url(#lp-unified-grad-h)"
            strokeWidth={4}
            strokeLinecap="round"
            pathLength={1}
            className="lp-unified-path"
          />
          <path
            d={`M 596 ${H_CONVERGE_Y - 8} L 610 ${H_CONVERGE_Y} L 596 ${H_CONVERGE_Y + 8}`}
            fill="none"
            stroke="#ff4d00"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="lp-converge-arrowhead"
          />
          <circle
            cx={542}
            cy={H_CONVERGE_Y}
            r={6.5}
            fill="#ffffff"
            stroke="#ff4d00"
            strokeWidth={2.5}
          />
          <circle cx={542} cy={H_CONVERGE_Y} r={2.5} fill="#ff4d00" />
        </svg>
      </div>

      {/* Tablet / Mobile Vertical Converging Flow */}
      <div className="lp-converge-svg-wrap lp-converge-mobile" aria-hidden="true">
        <svg
          viewBox="0 0 500 132"
          preserveAspectRatio="none"
          className="lp-converge-svg-v"
        >
          <defs>
            {JOURNEY_STAGES.map(stage => (
              <linearGradient
                key={`v-${stage.id}`}
                id={`lp-lane-grad-v-${stage.id}`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="0"
                y2="92"
              >
                <stop offset="0%" stopColor={stage.accentHex} stopOpacity="0.9" />
                <stop offset="56%" stopColor="#64748b" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#ff4d00" stopOpacity="1" />
              </linearGradient>
            ))}
            <linearGradient
              id="lp-unified-grad-v"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="92"
              x2="0"
              y2="124"
            >
              <stop offset="0%" stopColor="#ff4d00" />
              <stop offset="100%" stopColor="#ff7a33" />
            </linearGradient>
          </defs>

          {JOURNEY_STAGES.map((stage, i) => {
            const d = buildVerticalPath(V_LANE_XS[i]);
            const isActive = i === stageIndex;
            return (
              <g key={`v-lane-${stage.id}`}>
                <path
                  d={d}
                  fill="none"
                  stroke={`url(#lp-lane-grad-v-${stage.id})`}
                  strokeWidth={isActive ? 3.2 : 2}
                  strokeLinecap="round"
                  pathLength={1}
                  className={'lp-converge-path ' + (isActive ? 'is-active' : '')}
                  style={{ transitionDelay: `${i * 60}ms` }}
                />
                {isActive && (
                  <path
                    key={`v-beam-${stage.id}-${hitNonce}`}
                    d={d}
                    fill="none"
                    stroke="#ff4d00"
                    strokeWidth={4.2}
                    strokeLinecap="round"
                    pathLength={1}
                    className="lp-converge-beam"
                  />
                )}
              </g>
            );
          })}

          <path
            d={`M ${V_CONVERGE_X} 92 L ${V_CONVERGE_X} 120`}
            fill="none"
            stroke="url(#lp-unified-grad-v)"
            strokeWidth={4}
            strokeLinecap="round"
            pathLength={1}
            className="lp-unified-path"
          />
          <path
            d={`M ${V_CONVERGE_X - 8} 112 L ${V_CONVERGE_X} 124 L ${V_CONVERGE_X + 8} 112`}
            fill="none"
            stroke="#ff4d00"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="lp-converge-arrowhead"
          />
          <circle
            cx={V_CONVERGE_X}
            cy={92}
            r={6}
            fill="#ffffff"
            stroke="#ff4d00"
            strokeWidth={2.4}
          />
          <circle cx={V_CONVERGE_X} cy={92} r={2.2} fill="#ff4d00" />
        </svg>
      </div>
    </div>
  );
});

export default function BlueprintJourney() {
  const [stageState, setStageState] = useState({ index: 0, hitNonce: 0 });
  const stageIndex = stageState.index;
  const hitNonce = stageState.hitNonce;
  const [jumpNonce, setJumpNonce] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [movement, setMovement] = useState<MascotMovementId>('stand');
  const [emotionId, setEmotionId] = useState<MascotEmotionId>('neutral');
  const [hairColor, setHairColor] = useState<MascotHairColor>('brown');
  const [autoRotate, setAutoRotate] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [inView, setInView] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);

  const selectStage = useCallback((nextIdx: number, pauseAuto = false) => {
    setStageState(prev => ({ index: nextIdx, hitNonce: prev.hitNonce + 1 }));
    if (pauseAuto) setPlaying(false);
  }, []);

  const selectMovement = useCallback((nextMove: MascotMovementId) => {
    setMovement(nextMove);
    if (nextMove === 'jump') setJumpNonce(n => n + 1);
  }, []);

  const selectEmotion = useCallback((nextId: Exclude<MascotEmotionId, 'neutral'>) => {
    setEmotionId(prev => (prev === nextId ? 'neutral' : nextId));
  }, []);

  const handleUserInteract = useCallback(() => {
    setAutoRotate(false);
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isReduced) {
      setReducedMotion(true);
      setDrawn(true);
      setPlaying(false);
      setAutoRotate(false);
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        const visible = entries.some(entry => entry.isIntersecting);
        setInView(visible);
        if (visible) setDrawn(true);
      },
      { threshold: 0.18 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  // Career transformation auto-cycle
  useEffect(() => {
    if (!playing || !inView || reducedMotion) return;
    const timer = window.setInterval(() => {
      setStageState(prev => ({
        index: (prev.index + 1) % JOURNEY_STAGES.length,
        hitNonce: prev.hitNonce + 1,
      }));
    }, 4200);
    return () => window.clearInterval(timer);
  }, [playing, inView, reducedMotion]);

  const active = JOURNEY_STAGES[stageIndex];
  const activeMove = MASCOT_MOVEMENTS.find(m => m.id === movement) ?? MASCOT_MOVEMENTS[0];
  const activeEmotion =
    emotionId === 'neutral' ? null : MASCOT_EMOTIONS.find(e => e.id === emotionId) ?? null;
  const growthPct = Math.round(((stageIndex + 1) / JOURNEY_STAGES.length) * 100);

  return (
    <div
      ref={sectionRef}
      className={'lp-journey-outer ' + (drawn ? 'is-drawn' : '')}
    >
      <div className="lp-journey-card">
        <div className="lp-journey-copy">
          <h3 className="lp-journey-headline">
            Instead of scattered prep materials, <span>ठीक Nepal</span> brings
            every career path into{' '}
            <span className="lp-journey-accent">one unified blueprint</span>.
          </h3>
        </div>

        <div className="lp-journey-stage-row">
          <ConvergePanel
            stageIndex={stageIndex}
            hitNonce={hitNonce}
            onSelectStage={selectStage}
          />

          <div className="lp-mascot-viewport lp-mascot-viewport-3d">
            <div className="lp-mascot-hud-top">
              <span className="lp-mascot-stage-tag">{active.shortLabel}</span>
              <span className="lp-mascot-field-tag">
                {activeMove.label}
                {activeEmotion ? ` · ${activeEmotion.label}` : ''}
              </span>
            </div>

            <JourneyMascot3D
              stageIndex={stageIndex}
              hitNonce={hitNonce}
              jumpNonce={jumpNonce}
              movement={movement}
              emotionId={emotionId}
              hairColor={hairColor}
              autoRotate={autoRotate}
              reducedMotion={reducedMotion}
              onUserInteract={handleUserInteract}
            />

            <div className="lp-mascot-caption">
              <strong>{active.label}</strong>
              <span>Drag 360° · Scroll zoom · Arrow keys</span>
            </div>
          </div>
        </div>

        <div className="lp-journey-dock">
          <div className="lp-journey-steps" role="tablist" aria-label="Career outfits">
            {JOURNEY_STAGES.map((stage, i) => {
              const isActive = i === stageIndex;
              const isPassed = i < stageIndex;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={
                    'lp-journey-step-btn ' +
                    (isActive ? 'is-active ' : '') +
                    (isPassed ? 'is-passed' : '')
                  }
                  onClick={() => selectStage(i, true)}
                >
                  <span className="lp-journey-step-num">{i + 1}</span>
                  <span>{stage.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="lp-journey-dock-meta">
            <div className="lp-growth-bar-wrap" aria-hidden="true">
              <span style={{ transform: `scaleX(${growthPct / 100})` }} />
            </div>
            <button
              type="button"
              className="lp-journey-play-btn"
              onClick={() => setPlaying(p => !p)}
              disabled={reducedMotion}
              aria-label={playing ? 'Pause outfit cycle' : 'Play outfit cycle'}
            >
              {playing ? <Pause size={14} weight="fill" /> : <Play size={14} weight="fill" />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>
          </div>
        </div>

        <div className="lp-journey-extras">
          <div className="lp-spin-controls" role="group" aria-label="Mascot poses">
            <span className="lp-extras-label">Pose</span>
            {MASCOT_MOVEMENTS.map(m => {
              const isSelected = movement === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={'lp-spin-toggle-btn ' + (isSelected ? 'is-active' : '')}
                  onClick={() => selectMovement(m.id)}
                  aria-pressed={isSelected}
                >
                  <MovementIcon id={m.id} />
                  <span>{m.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              className={'lp-spin-toggle-btn ' + (autoRotate ? 'is-active' : '')}
              onClick={() => setAutoRotate(r => !r)}
              disabled={reducedMotion}
              aria-pressed={autoRotate}
            >
              <ArrowsClockwise size={14} weight="bold" />
              <span>Spin</span>
            </button>
            <button
              type="button"
              className="lp-spin-toggle-btn"
              onClick={() => setHairColor(h => (h === 'brown' ? 'black' : 'brown'))}
              aria-label={`Switch hair color, currently ${hairColor}`}
            >
              <span>Hair: {hairColor === 'brown' ? 'Brown' : 'Black'}</span>
            </button>
          </div>

          <div className="lp-emotion-controls" role="group" aria-label="Mascot moods">
            <span className="lp-extras-label">Mood</span>
            {MASCOT_EMOTIONS.map(em => {
              const isSelected = emotionId === em.id;
              return (
                <button
                  key={em.id}
                  type="button"
                  className={'lp-emotion-btn ' + (isSelected ? 'is-active' : '')}
                  onClick={() => selectEmotion(em.id)}
                  aria-pressed={isSelected}
                >
                  <EmotionIcon id={em.id} />
                  <span>{em.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
