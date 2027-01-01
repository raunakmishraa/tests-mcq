'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';

const LOGO_SRC = '/assets/aistudio/____Nepal___Orange_Logo___6_Editable_Layers_8f4534a7.png';

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  phase: number;
  ember: boolean;
  vx: number;
  vy: number;
}

export default function GalaxyFooter() {
  const footerRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const footer = footerRef.current;
    const canvas = canvasRef.current;
    if (!footer || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    let raf = 0;
    let visible = false;
    let lastFrame = 0;
    const pointer = { x: -999, y: -999, tx: -999, ty: -999 };
    const glow = { value: 0, target: 0 };

    const seedStars = () => {
      const area = Math.max(1, width * height);
      const count = Math.min(185, Math.max(68, Math.floor(area / 3000)));
      stars = Array.from({ length: count }, (_, i) => {
        const rand = (n: number) => {
          const s = Math.sin((i + 1) * n * 12.9898) * 43758.5453;
          return s - Math.floor(s);
        };
        return {
          x: rand(1.1) * width,
          y: rand(2.3) * height,
          r: 0.75 + rand(3.7) * 1.45,
          baseAlpha: 0.28 + rand(5.1) * 0.52,
          phase: rand(7.3) * Math.PI * 2,
          ember: rand(11.7) > 0.76,
          vx: (rand(13.1) - 0.5) * 0.12,
          vy: (rand(17.9) - 0.5) * 0.08,
        };
      });
    };

    const resize = () => {
      const rect = footer.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedStars();
    };

    const draw = (time: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (!reducedMotion && time - lastFrame < 32) {
        raf = requestAnimationFrame(draw);
        return;
      }
      lastFrame = time;
      ctx.clearRect(0, 0, width, height);

      glow.value += (glow.target - glow.value) * 0.1;
      if (pointer.tx > -500) {
        if (pointer.x < -500) {
          pointer.x = pointer.tx;
          pointer.y = pointer.ty;
        } else {
          pointer.x += (pointer.tx - pointer.x) * 0.16;
          pointer.y += (pointer.ty - pointer.y) * 0.16;
        }
      }

      // Rich interactive orange + starlight galaxy aura following pointer
      if (glow.value > 0.01 && pointer.x > -200) {
        const radius = 290;
        const aura = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, radius);
        aura.addColorStop(0, `rgba(255, 77, 0, ${0.26 * glow.value})`);
        aura.addColorStop(0.32, `rgba(255, 122, 51, ${0.12 * glow.value})`);
        aura.addColorStop(0.65, `rgba(255, 255, 255, ${0.04 * glow.value})`);
        aura.addColorStop(1, 'rgba(10, 10, 10, 0)');
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, width, height);
      }

      const nearby: { x: number; y: number; dist: number; ember: boolean }[] = [];
      const linkRadius = 215;

      for (const star of stars) {
        if (!reducedMotion) {
          star.x += star.vx;
          star.y += star.vy;
          if (star.x < -4) star.x = width + 4;
          if (star.x > width + 4) star.x = -4;
          if (star.y < -4) star.y = height + 4;
          if (star.y > height + 4) star.y = -4;
        }

        const twinkle = reducedMotion ? 1 : 0.72 + Math.sin(time * 0.0018 + star.phase) * 0.28;
        let boost = 0;
        let drawX = star.x;
        let drawY = star.y;

        if (glow.value > 0.01 && pointer.x > -200) {
          const dx = star.x - pointer.x;
          const dy = star.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkRadius) {
            const factor = 1 - dist / linkRadius;
            boost = factor * glow.value;
            drawX = star.x - dx * factor * 0.09 * glow.value;
            drawY = star.y - dy * factor * 0.09 * glow.value;
            nearby.push({ x: drawX, y: drawY, dist, ember: star.ember });
          }
        }

        const alpha = Math.min(1, star.baseAlpha * twinkle + boost * 0.75);
        const radius = star.r + boost * 1.15;

        ctx.beginPath();
        ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
        ctx.fillStyle = star.ember
          ? `rgba(255, 118, 48, ${alpha})`
          : `rgba(255, 255, 255, ${alpha})`;
        ctx.fill();

        if (boost > 0.22) {
          ctx.beginPath();
          ctx.arc(drawX, drawY, radius + 3.2 * boost, 0, Math.PI * 2);
          ctx.fillStyle = star.ember
            ? `rgba(255, 77, 0, ${boost * 0.30})`
            : `rgba(255, 255, 255, ${boost * 0.18})`;
          ctx.fill();
        }
      }

      if (nearby.length > 1 && glow.value > 0.03) {
        ctx.lineWidth = 0.9;
        for (let i = 0; i < nearby.length; i++) {
          const a = nearby[i];
          for (let j = i + 1; j < nearby.length; j++) {
            const b = nearby[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 118) {
              const strength = (1 - d / 118) * (1 - Math.max(a.dist, b.dist) / linkRadius) * glow.value;
              ctx.strokeStyle =
                a.ember || b.ember
                  ? `rgba(255, 98, 28, ${Math.min(0.85, strength * 0.72)})`
                  : `rgba(255, 255, 255, ${Math.min(0.55, strength * 0.42)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      if (!reducedMotion) raf = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      const rect = footer.getBoundingClientRect();
      pointer.tx = e.clientX - rect.left;
      pointer.ty = e.clientY - rect.top;
      glow.target = 1;
    };

    const onLeave = () => {
      glow.target = 0;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(footer);
    resize();

    const start = () => {
      if (visible && !document.hidden && !raf) raf = requestAnimationFrame(draw);
    };
    const visibility = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) start();
      else { cancelAnimationFrame(raf); raf = 0; }
    });
    visibility.observe(footer);
    const onVisibility = () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    footer.addEventListener('pointerenter', onMove, { passive: true });
    footer.addEventListener('pointermove', onMove, { passive: true });
    footer.addEventListener('pointerleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      footer.removeEventListener('pointerenter', onMove);
      footer.removeEventListener('pointermove', onMove);
      footer.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <footer ref={footerRef} className="lp-footer-band">
      <canvas ref={canvasRef} className="lp-galaxy-canvas" aria-hidden="true" />
      <div className="lp-footer">
        <div className="lp-footer-top">
          <div className="lp-footer-brand">
            <Link href="/" className="lp-wordmark" aria-label="ठीक Nepal home">
              <img
                src={LOGO_SRC}
                alt="ठीक Nepal logo"
                width={34}
                height={34}
                className="lp-logo-img"
              />
              <b style={{ color: '#FFFFFF' }}>
                <span>ठीक</span> Nepal
              </b>
            </Link>
            <p>
              Independent MCQ preparation for entrance, licensing, CTEVT, and public service exams across Nepal.
            </p>
          </div>
          <div className="lp-footer-cols">
            <nav className="lp-footer-col" aria-label="Exam sectors">
              <h4>Exams</h4>
              <Link href="/courses?field=medical">Medical &amp; Health</Link>
              <Link href="/courses?field=engineering">Engineering</Link>
              <Link href="/courses?field=it">IT &amp; Computing</Link>
              <Link href="/courses?field=management">Management</Link>
              <Link href="/courses?field=ctevt">CTEVT Diploma</Link>
              <Link href="/courses?field=public">Loksewa (PSC)</Link>
            </nav>
            <nav className="lp-footer-col" aria-label="Platform">
              <h4>Platform</h4>
              <Link href="/courses">All Courses</Link>
              <Link href="/#blueprint">Syllabi</Link>
              <Link href="/exam-pattern">Exam Pattern</Link>
              <Link href="/pricing">Plans</Link>
            </nav>
            <nav className="lp-footer-col" aria-label="Support">
              <h4>Resources</h4>
              <Link href="/faq">FAQ</Link>
              <Link href="/sign-in">Sign in</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
            </nav>
          </div>
        </div>
        <div className="lp-footer-bottom">
          <span suppressHydrationWarning>
            © {new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: 'Asia/Kathmandu' }).format(new Date())} ठीक Nepal. All rights reserved.
          </span>
          <span>Crack all entrance you want.</span>
        </div>
      </div>
    </footer>
  );
}
