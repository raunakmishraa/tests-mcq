'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  Brain,
  CalendarDots,
  Check,
  Circle,
  Flask,
  Heartbeat,
  Leaf,
  ListChecks,
  Minus,
  Notebook,
  Plus,
  X,
} from '@phosphor-icons/react';
import { CourseGrid, CourseDropdown, usePublicCourses } from './course-catalog';
import GalaxyFooter from './galaxy-footer';
import dynamic from 'next/dynamic';
import { AppearanceControl } from './appearance';

function JourneyPlaceholder() {
  return <div className="lp-journey-placeholder" role="status"><span><img src="/images/mascot/student.jpg" alt="" loading="lazy" width={180} height={180}/>Preparing interactive playground…</span></div>;
}

const BlueprintJourney = dynamic(() => import('./blueprint-journey'), { ssr: false, loading: JourneyPlaceholder });

function DeferredJourney() {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!ref.current || !('IntersectionObserver' in window)) { setReady(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setReady(true); observer.disconnect(); }
    }, { rootMargin: '300px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref}>{ready ? <BlueprintJourney/> : <JourneyPlaceholder/>}</div>;
}
import {
  BlueprintGridField,
  ContourWavesField,
  SpotlightRingsField,
} from './ambient-canvas';
import type { PublicCourse } from '../../lib/course-model';
import { courses as allCourses } from '../../lib/courses';
import { topics } from '../../lib/blueprint';
import {
  dailyQuestion,
  nepalDay,
  recentDays,
  practiceStreak,
  validHistory,
  DAILY_STORAGE_KEY,
  type DailyHistory,
} from '../../lib/daily-practice';

export const LOGO_SRC = '/assets/aistudio/____Nepal___Orange_Logo___6_Editable_Layers_8f4534a7.png';
const subjectIcons = [Heartbeat, Leaf, Flask, Atom, Brain];

const navLinks = [
  { href: '/#daily', label: 'Daily MCQ' },
  { href: '/courses', label: 'Courses' },
  { href: '/#blueprint', label: 'Playground' },
  { href: '/#features', label: 'How it works' },
  { href: '/pricing', label: 'Plans' },
];

export const questions = [
  ['Which exams are covered on ठीक Nepal?', 'ठीक Nepal covers entrance, licensing, CTEVT diploma, and public service exams including CEE-UG, IOE, B.Sc. CSIT, CMAT, CTEVT, NMCLE, NEC License, and Loksewa. CEE-UG is live today, with more exams rolling out soon.'],
  ['Can I try a question without an account?', 'Yes. The daily sample MCQ is right on this page with instant +1.00 / −0.25 feedback. Create a free account for chapter practice and saved history.'],
  ['Are these official exam past questions?', 'No. The current questions are original sample items for testing the platform. Verified editorial question banks will be added separately.'],
  ['How are mock exams scored?', 'Each exam follows its official scoring rule, including CEE-UG (+1.00 / −0.25), IOE (−10% negative marking), Loksewa (−20%), and no negative marking for CTEVT, NMCLE, and NEC.'],
  ['Can I practice on my phone?', 'Yes. Every screen, from daily MCQs and syllabus browsers to timed mocks and review, works smoothly on phones down to 390px wide.'],
  ['Will my daily practice streak sync across devices?', 'Your daily MCQ streak is saved in your account when signed in. Guest daily practice stays in your browser.'],
  ['Can I buy a paid subscription now?', 'Not yet. The platform is open for free testing; paid plans and checkout are not enabled yet.'],
  ['Is ठीक Nepal affiliated with MEC, TU, or PSC?', 'No. ठीक Nepal is an independent exam preparation platform. Always verify official notices directly with the respective exam authority.'],
] as const;

export function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <Link href="/" className="lp-wordmark" aria-label="ठीक Nepal home">
      <img
        src={LOGO_SRC}
        alt="ठीक Nepal logo"
        width={34}
        height={34}
        className="lp-logo-img"
      />
      <b style={dark ? { color: '#FFFFFF' } : undefined}>
        <span>ठीक</span> Nepal
      </b>
    </Link>
  );
}

function CTA({ children = 'Start practicing' }: { children?: ReactNode }) {
  return (
    <Link href="/sign-up" className="lp-cta button-md">
      {children}
      <ArrowRight size={16} weight="bold" aria-hidden="true" />
    </Link>
  );
}

type HeaderSession = {
  authenticated: boolean;
  user?: { name: string; email: string; role: string };
};

export function MarketingHeader() {
  const catalog = usePublicCourses();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [session, setSession] = useState<HeaderSession | null>(null);
  const path = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => { setOpen(false); }, [path]);

  useEffect(() => {
    let active = true;
    const loadSession = () => {
      fetch('/api/v1/auth/session', { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : { authenticated: false }))
        .then((data: HeaderSession) => {
          if (active) setSession(data);
        })
        .catch(() => {});
    };
    loadSession();
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadSession();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [path]);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      setScrolled(y > 18);
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, y / max));
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${ratio})`;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.querySelector<HTMLElement>('select,a')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); menuButton.current?.focus(); }
      if (event.key === 'Tab') {
        const elements = [menuButton.current, ...Array.from(panel.current?.querySelectorAll<HTMLElement>('a,button,select') ?? [])].filter(Boolean) as HTMLElement[];
        const first = elements[0], last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    const viewport = window.matchMedia('(min-width: 961px)');
    const onResize = () => { if (viewport.matches) setOpen(false); };
    viewport.addEventListener('change', onResize);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = old;
      window.removeEventListener('keydown', onKey);
      viewport.removeEventListener('change', onResize);
    };
  }, [open]);

  const signedInUser = session?.authenticated ? session.user : null;
  const workspaceHref = signedInUser && signedInUser.role !== 'student' ? '/admin' : '/app';
  const initials = signedInUser?.name
    ? signedInUser.name.split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase()
    : '';

  return (
    <>
      <a href="#main-content" className="lp-skip">Skip to content</a>
      <header className={'lp-header ' + (scrolled ? 'is-scrolled' : '')}>
        <div className="lp-nav">
          <Wordmark />
          <nav className="lp-nav-links" aria-label="Main navigation">
            {navLinks.map(link =>
              link.href === '/courses' ? (
                <CourseDropdown key={link.href} catalog={catalog} />
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={path === link.href ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              )
            )}
          </nav>
          <div className="lp-nav-actions">
            <AppearanceControl/>
            {signedInUser ? (
              <>
                <Link href={workspaceHref} className="lp-cta button-md" title={signedInUser.name}>
                  <span className="lp-user-chip" aria-hidden="true">{initials}</span>
                  <span>Workspace</span>
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <Link href="/sign-in" className="lp-signin">Sign in</Link>
                <CTA />
              </>
            )}
          </div>
          <button
            ref={menuButton}
            className={'lp-menu-toggle ' + (open ? 'is-open' : '')}
            type="button"
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            aria-expanded={open}
            aria-controls="lp-mobile-menu"
            onClick={() => setOpen(v => !v)}
          >
            <span />
            <span />
            <span />
          </button>
          <span ref={progressRef} className="lp-scroll-progress" aria-hidden="true" />
        </div>
      </header>

      {open && (
        <div ref={panel} className="lp-mobile-menu" id="lp-mobile-menu" role="dialog" aria-modal="true" aria-label="Navigation">
          <nav aria-label="Mobile navigation">
            <AppearanceControl/>
            {navLinks.map(link =>
              link.href === '/courses' ? (
                <CourseDropdown key={link.href} catalog={catalog} onNavigate={() => setOpen(false)} />
              ) : (
                <Link
                  onClick={() => setOpen(false)}
                  href={link.href}
                  key={link.href}
                  aria-current={path === link.href ? 'page' : undefined}
                >
                  {link.label}
                  <ArrowUpRight size={20} />
                </Link>
              )
            )}
            {signedInUser ? (
              <Link href={workspaceHref} onClick={() => setOpen(false)} className="lp-cta button-md">
                <span className="lp-user-chip" aria-hidden="true">{initials}</span>
                <span>Open workspace ({signedInUser.name.split(' ')[0]})</span>
                <ArrowRight size={18} />
              </Link>
            ) : (
              <>
                <Link href="/sign-in" onClick={() => setOpen(false)}>
                  Sign in
                  <ArrowUpRight size={20} />
                </Link>
                <Link href="/sign-up" onClick={() => setOpen(false)} className="lp-cta button-md">
                  Start practicing
                  <ArrowRight size={18} />
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </>
  );
}

export function MarketingFooter() {
  return <GalaxyFooter />;
}

function DailyChallenge({ initialDay }: { initialDay: string }) {
  const [day, setDay] = useState(initialDay);
  const [history, setHistory] = useState<DailyHistory>({});
  const [loaded, setLoaded] = useState(false);
  const [account, setAccount] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dailyError, setDailyError] = useState('');

  useEffect(() => {
    let active=true;
    async function loadDaily(){
      try{
        const session=await fetch('/api/v1/auth/session',{cache:'no-store'});
        if(!session.ok)throw Error('Could not check your session.');
        const {authenticated}=await session.json();
        if(!active)return;setAccount(Boolean(authenticated));
        if(authenticated){const response=await fetch('/api/v1/daily',{cache:'no-store'});if(!response.ok)throw Error('Could not load your daily progress.');const data=await response.json();if(active){setHistory(validHistory(data.history));setDay(data.day);}}
        else{try{setHistory(validHistory(JSON.parse(localStorage.getItem(DAILY_STORAGE_KEY)??'{}')))}catch{}}
        if(active){setLoaded(true);setDailyError('');}
      }catch(e){if(active){setDailyError((e as Error).message);setLoaded(false);}}
    }
    void loadDaily();
    const refresh = () => setDay(nepalDay());
    refresh();
    const timer = window.setInterval(()=>{refresh();if(document.visibilityState==='visible')void loadDaily()}, 30_000);
    const onStorage = (e: StorageEvent) => {
      if(e.key===DAILY_STORAGE_KEY||e.key==='mcq.auth.logout')void loadDaily();
    };
    window.addEventListener('storage', onStorage);
    return () => { active=false;window.clearInterval(timer); window.removeEventListener('storage', onStorage); };
  }, []);

  const q = dailyQuestion(day);
  const selected = history[day];
  const answered = selected !== undefined;
  const isCorrect = answered && selected === q.correct;
  const topic = topics.find(t => t.id === q.topic);
  const streak = practiceStreak(history, day);
  const dates = recentDays(day);

  async function choose(i: number) {
    if (!loaded || answered || saving) return;
    if(account){setSaving(true);setDailyError('');try{const r=await fetch('/api/v1/daily',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({selected:i})});const data=await r.json();if(!r.ok)throw Error(data.error||'Progress could not be saved. Try again.');setHistory(validHistory(data.history));setDay(data.day)}catch(e){setDailyError((e as Error).message)}finally{setSaving(false)}return;}
    const next = { ...history, [day]: i };
    setHistory(next);
    try { localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(next)); }
    catch {}
  }

  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(day + 'T00:00:00Z'));

  return (
    <div className="lp-daily-outer">
      <article id="daily" className="lp-daily" aria-labelledby="daily-title">
        <div className="lp-daily-head">
          <div className="lp-daily-title">
            <span className="lp-daily-icon">
              <CalendarDots size={20} weight="regular" aria-hidden="true" />
            </span>
            <div>
              <h2 id="daily-title">Daily question</h2>
              <p className="caption-2">{dateLabel} · Demo sample</p>
            </div>
          </div>
          <span
            className={
              'lp-daily-score-chip ' +
              (answered ? (isCorrect ? 'is-correct' : 'is-wrong') : '')
            }
          >
            {answered ? (isCorrect ? '+1.00 mark' : '−0.25 mark') : '+1.00 / −0.25'}
          </span>
        </div>

        <div className="lp-daily-content">
          {dailyError&&<p role="alert" className="lp-daily-meta">{dailyError}</p>}
          <p className="lp-daily-meta">
            {topic?.subjectName ?? 'CEE'} · {topic?.name}
          </p>
          <h3>{q.stem}</h3>

          <fieldset className="lp-options" disabled={!loaded || answered || saving}>
            <legend className="sr-only">Choose one answer to reveal the explanation</legend>
            {q.options.map((option, i) => {
              const correct = answered && i === q.correct;
              const wrong = answered && selected === i && !correct;
              return (
                <button
                  key={i}
                  type="button"
                  className={'lp-choice ' + (correct ? 'is-correct' : wrong ? 'is-wrong' : '')}
                  aria-label={`Option ${'ABCD'[i]}: ${option}`}
                  onClick={() => choose(i)}
                >
                  <span className="lp-choice-key">{'ABCD'[i]}</span>
                  <span>{option}</span>
                  {correct ? (
                    <Check size={18} weight="bold" aria-hidden="true" />
                  ) : wrong ? (
                    <X size={18} weight="bold" aria-hidden="true" />
                  ) : (
                    <Circle size={14} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </fieldset>

          <div className={'lp-feedback ' + (answered ? 'has-answer' : '')} aria-live="polite">
            {answered ? (
              <>
                <strong className="body-4">
                  {isCorrect ? 'Correct (+1.00)' : 'Incorrect (−0.25) · Answer: ' + q.options[q.correct]}
                </strong>
                <p className="body-6">{q.explanation}</p>
              </>
            ) : (
              <p className="caption-2">Select an option to check your score and reveal the explanation.</p>
            )}
          </div>
        </div>

        <div className="lp-daily-foot">
          <div>
            <p className="title-4">
              {loaded ? `${streak} day${streak === 1 ? '' : 's'} streak` : 'Practice streak'}
            </p>
            {account&&<Link href="/app">View workspace streak</Link>}
            <div className="lp-week" aria-label="Practice history for the last seven days">
              {dates.map(d => (
                <span
                  className={'lp-day ' + (d === day ? 'today ' : '') + (Object.hasOwn(history, d) ? 'done' : '')}
                  key={d}
                  title={d}
                  aria-label={d + (Object.hasOwn(history, d) ? ' completed' : ' not completed')}
                >
                  <span>
                    {new Intl.DateTimeFormat('en-GB', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'))}
                  </span>
                  {Object.hasOwn(history, d) ? <Check size={12} weight="bold" /> : <Circle size={10} />}
                </span>
              ))}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

function CountUp({ to, suffix = '' }: { to: number; suffix?: string }) {
  const [value, setValue] = useState(to);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(to);
      return;
    }
    let started = false;
    let raf = 0;
    const run = () => {
      if (started) return;
      started = true;
      const start = performance.now();
      const duration = 680;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setValue(Math.round(to * eased));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          run();
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(node);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [to]);

  return (
    <b ref={ref}>
      {value}
      {suffix}
    </b>
  );
}

function Reveal({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (node.getBoundingClientRect().top > window.innerHeight) node.classList.add('reveal-pending');
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            node.classList.remove('reveal-pending');
            node.classList.add('reveal-visible');
            observer.disconnect();
          }
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <section id={id} ref={ref} className={'lp-reveal ' + className}>{children}</section>;
}

function Tagline() {
  const ref = useRef<HTMLElement>(null);
  const lines = ['Know which chapters cost you marks.', 'Spend tomorrow practicing those.'];

  useEffect(() => {
    const node = ref.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const words = Array.from(node.querySelectorAll<HTMLElement>('.lp-reveal-word'));
    node.classList.add('words-ready');

    let raf = 0;
    const mark = node.querySelector<HTMLElement>('.lp-tagline-mark');
    const reveal = () => {
      raf = 0;
      const rect = node.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const start = vh * 0.88;
      const end = vh * 0.28;
      const progress = Math.min(1, Math.max(0, (start - rect.top) / Math.max(1, start - end)));
      const activeCount = Math.round(progress * words.length);
      words.forEach((word, index) => {
        if (index < activeCount) word.classList.add('word-visible');
      });
      if (mark) {
        mark.style.transform = `translate3d(0, ${(0.5 - progress) * 16}px, 0) rotate(${(progress - 0.5) * 10}deg)`;
      }
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(reveal);
    };

    reveal();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <section ref={ref} className="lp-tagline">
      <ContourWavesField />
      <div className="lp-tagline-inner">
        <span className="lp-tagline-mark">
          <img
            src={LOGO_SRC}
            alt=""
            width={44}
            height={44}
            className="lp-logo-img"
            style={{ width: 44, height: 44, borderRadius: 10 }}
          />
        </span>
        <h2 aria-label={lines.join(' ')}>
          {lines.map((line, i) => (
            <span className="lp-tagline-line" key={line} aria-hidden="true">
              {line.split(' ').map((word, j) => (
                <span
                  key={j}
                  className="lp-reveal-word"
                  style={{ transitionDelay: Math.min((i === 0 ? j : j + 4) * 30, 240) + 'ms' }}
                >
                  {word}{' '}
                </span>
              ))}
            </span>
          ))}
        </h2>
      </div>
    </section>
  );
}

const MARQUEE_ITEMS = [
  'Medical Education Commission',
  'Tribhuvan University IOE',
  'TU IOST CSIT',
  'TU Faculty of Management',
  'CTEVT Diploma',
  'Nepal Medical Council',
  'Nepal Engineering Council',
  'Public Service Commission',
];

function ExamMarquee() {
  const repeated = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
  return (
    <div className="lp-marquee" aria-label="Exam authorities across Nepal">
      <div className="lp-marquee-track">
        {repeated.map((label, i) => (
          <span key={`${label}-${i}`} className="lp-marquee-item" aria-hidden={i >= MARQUEE_ITEMS.length}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

function StudyFlowSection() {
  const visualRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = visualRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const centered = Math.max(-1, Math.min(1, (rect.top + rect.height / 2 - vh / 2) / vh));
      el.style.setProperty('--photo-shift', `${centered * -18}px`);
      el.style.setProperty('--card-shift', `${centered * 12}px`);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <Reveal id="features" className="lp-wrap lp-section lp-study-flow">
      <div className="lp-study-copy">
        <h2 className="heading-2">A study routine you can repeat.</h2>
        <p className="body-3">
          Start with your weakest chapter. Understand why an answer costs marks, then schedule it before your next session.
        </p>
        <div className="lp-study-steps">
          <div className="lp-study-step">
            <span className="lp-step-num">01</span>
            <div>
              <h3 className="heading-6">Pick a chapter</h3>
              <p className="body-6">Focus on one syllabus chapter or mix questions across subjects.</p>
            </div>
          </div>
          <div className="lp-study-step">
            <span className="lp-step-num">02</span>
            <div>
              <h3 className="heading-6">Answer at your pace</h3>
              <p className="body-6">Run untimed drills for mastery or take timed mocks with real negative marking.</p>
            </div>
          </div>
          <div className="lp-study-step">
            <span className="lp-step-num">03</span>
            <div>
              <h3 className="heading-6">Revisit your mistakes</h3>
              <p className="body-6">Every wrong response lands in your mistake notebook and spaced revision queue.</p>
            </div>
          </div>
        </div>
      </div>

      <div ref={visualRef} className="lp-study-visual-outer">
        <div className="lp-study-photo-frame">
          <img
            src="/study-session.webp"
            width="1000"
            height="667"
            alt="Student writing practice answers in a notebook at a home study desk"
            loading="lazy"
          />
        </div>
        <div className="lp-study-paper">
          <div className="lp-paper-top">
            <Notebook size={18} aria-hidden="true" />
            <span>Mistake notebook</span>
          </div>
          <div className="lp-paper-question">
            <span className="caption-4 mono">Physics · Mechanics</span>
            <p className="title-3" style={{ color: 'var(--lp-ink)' }}>
              A 2 kg object accelerates at 3 m/s². What is its net force?
            </p>
            <div className="lp-paper-choice">
              <X size={16} aria-hidden="true" /> 5 N (−0.25)
            </div>
            <div className="lp-paper-choice correct">
              <Check size={16} aria-hidden="true" /> 6 N (+1.00)
            </div>
            <p className="body-6">F = ma = 2 × 3 = 6 N</p>
          </div>
          <span className="lp-paper-save">
            <ListChecks size={16} aria-hidden="true" /> Saved for revision review
          </span>
        </div>
      </div>
    </Reveal>
  );
}

const TOTAL_SECTORS = new Set(allCourses.map(c => c.category)).size;
const TOTAL_SUBJECTS = allCourses.reduce((sum, c) => sum + (c.syllabus?.length ?? 0), 0);

export default function Landing({ initialDay }: { initialDay: string }) {

  return (
    <div className="lp-page">
      <MarketingHeader />
      <main id="main-content" tabIndex={-1}>
        <div className="lp-hero-band">
          <BlueprintGridField />
          <section className="lp-hero lp-wrap">
            <div className="lp-hero-copy">
              <p className="lp-overline">Entrance, license and public service exams in Nepal</p>
              <h1 className="heading-1">
                Crack the exam
                <br />
                one question at a time.
              </h1>
              <p className="lp-lede">
                Practice chapter wise MCQs mapped to real Nepal exam blueprints, negative marking rules, and clear mistake review.
              </p>
              <div className="lp-hero-actions">
                <Link href="/sign-up" className="lp-cta button-md">
                  Start practicing
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link href="/courses" className="lp-text-link body-4">
                  Explore courses
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>
              <div className="lp-hero-meta">
                <span>Medical</span>
                <span aria-hidden="true">·</span>
                <span>Engineering</span>
                <span aria-hidden="true">·</span>
                <span>IT</span>
                <span aria-hidden="true">·</span>
                <span>Management</span>
                <span aria-hidden="true">·</span>
                <span>CTEVT</span>
                <span aria-hidden="true">·</span>
                <span>Loksewa</span>
              </div>
            </div>

            <div className="lp-hero-parallax">
              <DailyChallenge initialDay={initialDay} />
            </div>
          </section>
        </div>

        <div className="lp-exam-band">
          <div className="lp-wrap lp-exam-inner">
            <div className="lp-exam-fact">
              <CountUp to={TOTAL_SECTORS} />
              <span>Exam sectors</span>
            </div>
            <div className="lp-exam-fact">
              <CountUp to={TOTAL_SUBJECTS} />
              <span>Syllabus subject groups</span>
            </div>
            <div className="lp-exam-fact">
              <CountUp to={allCourses.length} />
              <span>Exam courses</span>
            </div>
            <div className="lp-exam-fact">
              <b className="mono">MCQ</b>
              <span>Chapter practice</span>
            </div>
          </div>
        </div>

        <ExamMarquee />

        <Reveal id="courses" className="lp-wrap lp-section lp-courses">
          <div className="lp-section-intro">
            <h2 className="heading-2">Find your exam.</h2>
          </div>
          <CourseGrid featured />
          <Link href="/courses" className="lp-text-link body-4">
            Explore all courses
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </Reveal>

        <Tagline />

        <Reveal id="blueprint" className="lp-wrap lp-section">
          <div className="lp-section-intro">
            <h2 className="heading-2">One blueprint as you grow.</h2>
          </div>
          <DeferredJourney />
        </Reveal>

        <StudyFlowSection />

        <Reveal className="lp-wrap lp-section lp-faq" id="faq">
          <div className="lp-section-intro">
            <h2 className="heading-2">Questions before you start?</h2>
          </div>
          <div className="lp-faq-list">
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary className="title-3">
                  {q}
                  <span>
                    <Plus size={18} className="lp-faq-plus" aria-hidden="true" />
                    <Minus size={18} className="lp-faq-minus" aria-hidden="true" />
                  </span>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </Reveal>

        <Reveal className="lp-wrap lp-end-outer">
          <div className="lp-end">
            <SpotlightRingsField />
            <div>
              <h2 className="heading-2">Make today&apos;s practice count.</h2>
              <p className="body-3">
                Choose your course and build exam discipline one question at a time.
              </p>
            </div>
            <Link href="/courses" className="lp-cta button-md">
              Browse courses
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </Reveal>
      </main>
      <MarketingFooter />
    </div>
  );
}

export function PublicCourses({ course, initial }: { course?: PublicCourse; initial: PublicCourse[] }) {
  const config = course?.blueprint;
  const syllabus = course?.syllabus ?? [];
  return (
    <div className="lp-page">
      <MarketingHeader />
      <main className="lp-wrap course-public" id="main-content" tabIndex={-1}>
        {!course ? (
          <>
            <div className="course-page-head">
              <h1 className="heading-1">Explore courses.</h1>
            </div>
            <CourseGrid initial={initial} />
          </>
        ) : (
          <>
            <Link className="lp-text-link body-4" href="/courses">← All courses</Link>
            <div className="course-detail-hero">
              <div>
                <span className={'course-status ' + (course.status === 'available' ? 'available' : 'upcoming')}>
                  {course.status === 'available' ? 'Live' : 'Coming soon'}
                </span>
                <h1 className="heading-1">{course.name}</h1>
                <p className="body-3">{course.description}</p>
                {course.authority && (
                  <p className="course-detail-authority">
                    {course.authority} · {course.category}{course.examType ? ` · ${course.examType}` : ''}
                  </p>
                )}
              </div>
              {course.status === 'available' && (
                <Link className="lp-cta button-md" href={'/app/courses/' + course.id}>
                  Open {course.shortName} course
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
            </div>

            <section className="course-exam-facts" aria-label="Exam pattern">
              <div>
                <b>{course.questionCount ?? 'Obj.'}</b>
                <span>{course.formatSummary ?? 'Exam format'}</span>
              </div>
              <div>
                <b>{course.durationMinutes ? `${course.durationMinutes} min` : '1st Paper'}</b>
                <span>exam duration</span>
              </div>
              <div>
                <b>{course.markingRule ?? 'Standard MCQ'}</b>
                <span>scoring &amp; pass rule</span>
              </div>
            </section>

            {course.status === 'available' && config?.subjects?.length ? (
              <section className="course-detail-subjects">
                <h2 className="heading-2">Subjects and chapters</h2>
                <div className="lp-subject-list">
                  {config.subjects.map((s, i) => {
                    const Icon = subjectIcons[i % subjectIcons.length];
                    return (
                      <details key={s.id} className="lp-subject" open={i === 0}>
                        <summary>
                          <span className="lp-subject-icon">
                            <Icon size={22} aria-hidden="true" />
                          </span>
                          <span className="title-1">{s.name}</span>
                          <span className="lp-marks">
                            {s.topics.reduce((n, t) => n + t[2], 0)} marks
                          </span>
                          <Plus size={18} className="lp-subject-plus" aria-hidden="true" />
                        </summary>
                        <div className="lp-chapters">
                          {s.topics.map(([id, name, weight]) => (
                            <Link key={id} href={`/app/courses/${course.id}/${s.id}/${id}`}>
                              <span>{name}</span>
                              <b>
                                {weight} marks <ArrowUpRight size={14} aria-hidden="true" />
                              </b>
                            </Link>
                          ))}
                        </div>
                      </details>
                    );
                  })}
                </div>
              </section>
            ) : syllabus.length ? (
              <section className="course-detail-subjects">
                <h2 className="heading-2">Subjects and syllabus chapters</h2>
                <div className="lp-subject-list">
                  {syllabus.map((s, i) => {
                    const Icon = subjectIcons[i % subjectIcons.length];
                    return (
                      <details key={s.id} className="lp-subject" open={i === 0}>
                        <summary>
                          <span className="lp-subject-icon">
                            <Icon size={22} aria-hidden="true" />
                          </span>
                          <span className="title-1">{s.name}</span>
                          <span className="lp-marks">{s.weightLabel}</span>
                          <Plus size={18} className="lp-subject-plus" aria-hidden="true" />
                        </summary>
                        <div className="course-syllabus-rows">
                          {s.chapters.map(ch => (
                            <div key={ch.name} className="course-syllabus-row">
                              <span>{ch.name}</span>
                              {ch.allocation ? <b>{ch.allocation} Qs</b> : <b>Core topic</b>}
                            </div>
                          ))}
                        </div>
                      </details>
                    );
                  })}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>
      <MarketingFooter />
    </div>
  );
}
