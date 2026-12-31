'use client';

import { useEffect, useRef } from 'react';

function useCanvasHost(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  drawFrame: (
    ctx: CanvasRenderingContext2D,
    state: {
      width: number;
      height: number;
      time: number;
      px: number;
      py: number;
      glow: number;
      reducedMotion: boolean;
    }
  ) => void
) {
  const drawRef = useRef(drawFrame);
  drawRef.current = drawFrame;

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let raf = 0;
    let visible = false;
    let lastFrame = 0;
    const pointer = { x: -999, y: -999, tx: -999, ty: -999 };
    const glow = { value: 0, target: 0 };

    const renderOnce = (time: number) => {
      if (!width || !height) return;
      drawRef.current(ctx, {
        width,
        height,
        time,
        px: pointer.x,
        py: pointer.y,
        glow: glow.value,
        reducedMotion,
      });
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderOnce(performance.now());
    };

    const tick = (time: number) => {
      if (!visible || document.hidden) { raf = 0; return; }
      if (time - lastFrame < 32) { raf = requestAnimationFrame(tick); return; }
      lastFrame = time;
      glow.value += (glow.target - glow.value) * 0.1;
      if (pointer.tx > -500) {
        if (pointer.x < -500) {
          pointer.x = pointer.tx;
          pointer.y = pointer.ty;
        } else {
          pointer.x += (pointer.tx - pointer.x) * 0.14;
          pointer.y += (pointer.ty - pointer.y) * 0.14;
        }
      }
      renderOnce(time);
      if (visible && !reducedMotion) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    const startLoop = () => {
      if (!reducedMotion && visible && !document.hidden && !raf) {
        raf = requestAnimationFrame(tick);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      const rect = host.getBoundingClientRect();
      pointer.tx = e.clientX - rect.left;
      pointer.ty = e.clientY - rect.top;
      glow.target = 1;
      startLoop();
    };

    const onLeave = () => {
      glow.target = 0;
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    const visibilityObserver = new IntersectionObserver(
      entries => {
        visible = entries.some(entry => entry.isIntersecting);
        if (visible) startLoop();
        else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0 }
    );
    visibilityObserver.observe(host);
    const onVisibility = () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    resize();
    startLoop();

    host.addEventListener('pointerenter', onMove, { passive: true });
    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointerenter', onMove);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, [canvasRef]);
}

/** Light architectural dot-matrix & blueprint crosshair glow for the Hero band. */
export function BlueprintGridField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useCanvasHost(ref, (ctx, { width, height, time, px, py, glow, reducedMotion }) => {
    ctx.clearRect(0, 0, width, height);

    const spacing = 34;
    const radius = 190;

    // Soft radial warmth following pointer
    if (glow > 0.01 && px > -200) {
      const aura = ctx.createRadialGradient(px, py, 0, px, py, radius * 1.25);
      aura.addColorStop(0, `rgba(255, 77, 0, ${0.095 * glow})`);
      aura.addColorStop(0.45, `rgba(255, 112, 43, ${0.038 * glow})`);
      aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);
    }

    const cols = Math.ceil(width / spacing);
    const rows = Math.ceil(height / spacing);
    const offsetX = (width - (cols - 1) * spacing) / 2;
    const offsetY = (height - (rows - 1) * spacing) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = offsetX + c * spacing;
        const y = offsetY + r * spacing;

        // Soft vignette so grid fades cleanly at edges
        const edgeX = Math.min(x, width - x) / Math.max(1, width * 0.22);
        const edgeY = Math.min(y, height - y) / Math.max(1, height * 0.25);
        const edgeFade = Math.min(1, Math.max(0, Math.min(edgeX, edgeY)));
        if (edgeFade <= 0.04) continue;

        let factor = 0;
        if (glow > 0.01 && px > -200) {
          const dist = Math.hypot(x - px, y - py);
          if (dist < radius) {
            factor = (1 - dist / radius) * glow;
          }
        }

        const pulse = reducedMotion
          ? 0
          : Math.sin(time * 0.0012 + c * 0.45 + r * 0.35) * 0.08;
        const baseAlpha = (0.28 + pulse) * edgeFade;
        const isMajor = r % 3 === 0 && c % 3 === 0;

        if (factor > 0.08 && isMajor) {
          // Subtle drafting crosshair tick on major blueprint nodes
          const arm = 3 + factor * 3.5;
          ctx.strokeStyle = `rgba(255, 77, 0, ${(0.22 + factor * 0.58) * edgeFade})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x - arm, y);
          ctx.lineTo(x + arm, y);
          ctx.moveTo(x, y - arm);
          ctx.lineTo(x, y + arm);
          ctx.stroke();
        } else {
          const dotR = (isMajor ? 1.5 : 1.05) + factor * 1.6;
          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fillStyle =
            factor > 0.04
              ? `rgba(255, 77, 0, ${Math.min(0.82, (baseAlpha + factor * 0.65) * edgeFade)})`
              : `rgba(115, 115, 115, ${baseAlpha})`;
          ctx.fill();
        }
      }
    }
  });

  return <canvas ref={ref} className="lp-ambient-canvas" aria-hidden="true" />;
}

/** Dark flowing Himalayan ridge contours reacting gently to pointer proximity. */
export function ContourWavesField({ compact = false }: { compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useCanvasHost(ref, (ctx, { width, height, time, px, py, glow, reducedMotion }) => {
    ctx.clearRect(0, 0, width, height);

    const t = reducedMotion ? 0 : time * 0.00055;
    const lineCount = compact ? 9 : 11;
    const step = 18;
    const influenceRadius = compact ? 170 : 240;

    if (glow > 0.01 && px > -200) {
      const aura = ctx.createRadialGradient(px, py, 0, px, py, influenceRadius * 1.25);
      aura.addColorStop(0, `rgba(255, 77, 0, ${0.22 * glow})`);
      aura.addColorStop(0.45, `rgba(255, 118, 48, ${0.08 * glow})`);
      aura.addColorStop(1, 'rgba(10, 10, 10, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);
    }

    for (let i = 0; i < lineCount; i++) {
      const progress = i / Math.max(1, lineCount - 1);
      const baseY = height * (0.14 + progress * 0.76);
      const amp = (compact ? 12 : 20) + Math.sin(i * 0.8) * 6;
      const freq = 0.0042 + (i % 3) * 0.0011;
      const phase = i * 0.72;

      let peakGlow = 0;
      ctx.beginPath();

      for (let x = 0; x <= width + step; x += step) {
        let y =
          baseY +
          Math.sin(x * freq + t + phase) * amp +
          Math.sin(x * freq * 2.1 - t * 0.7 + phase * 1.4) * (amp * 0.34);

        if (glow > 0.01 && px > -200) {
          const dx = x - px;
          const dy = y - py;
          const dist = Math.hypot(dx, dy);
          if (dist < influenceRadius) {
            const factor = (1 - dist / influenceRadius) * glow;
            const bend = factor * factor * 24;
            y += dy < 0 ? -bend : bend * 0.65;
            if (factor > peakGlow) peakGlow = factor;
          }
        }

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const baseAlpha = 0.07 + Math.sin(progress * Math.PI) * 0.08;
      if (peakGlow > 0.08) {
        const grad = ctx.createLinearGradient(0, baseY, width, baseY);
        const cx = Math.min(0.95, Math.max(0.05, px / Math.max(1, width)));
        const span = 0.24;
        grad.addColorStop(0, `rgba(255, 255, 255, ${baseAlpha})`);
        grad.addColorStop(Math.max(0, cx - span), `rgba(255, 255, 255, ${baseAlpha})`);
        grad.addColorStop(cx, `rgba(255, 98, 28, ${Math.min(0.82, baseAlpha + peakGlow * 0.62)})`);
        grad.addColorStop(Math.min(1, cx + span), `rgba(255, 255, 255, ${baseAlpha})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${baseAlpha})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1 + peakGlow * 0.9;
      } else {
        ctx.strokeStyle = `rgba(255, 255, 255, ${baseAlpha})`;
        ctx.lineWidth = 1;
      }
      ctx.stroke();
    }
  });

  return <canvas ref={ref} className="lp-ambient-canvas" aria-hidden="true" />;
}

/** Tactile concentric compass rings & warm radial sheen for the closing CTA card. */
export function SpotlightRingsField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useCanvasHost(ref, (ctx, { width, height, time, px, py, glow, reducedMotion }) => {
    ctx.clearRect(0, 0, width, height);

    // Anchor subtly near the CTA button on idle, glide smoothly to cursor on hover
    const anchorX = width * 0.84;
    const anchorY = height * 0.5;
    const ox = glow > 0.02 && px > -200 ? anchorX + (px - anchorX) * glow : anchorX;
    const oy = glow > 0.02 && py > -200 ? anchorY + (py - anchorY) * glow : anchorY;

    const maxR = Math.max(width, height) * 0.68;
    const aura = ctx.createRadialGradient(ox, oy, 0, ox, oy, maxR * 0.6);
    aura.addColorStop(0, `rgba(255, 77, 0, ${0.06 + glow * 0.08})`);
    aura.addColorStop(0.5, `rgba(255, 118, 48, ${0.02 + glow * 0.03})`);
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);

    const ringCount = 4;
    const drift = reducedMotion ? 0 : (time * 0.018) % 58;
    for (let i = 0; i < ringCount; i++) {
      const radius = 56 + i * 58 + drift * 0.5;
      if (radius > maxR) continue;
      const fade = (1 - radius / maxR) * (0.09 + glow * 0.14);
      ctx.beginPath();
      ctx.arc(ox, oy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 77, 0, ${fade})`;
      ctx.lineWidth = 1;
      if (i % 2 === 1) ctx.setLineDash([4, 6]);
      else ctx.setLineDash([]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  });

  return <canvas ref={ref} className="lp-ambient-canvas" aria-hidden="true" />;
}
