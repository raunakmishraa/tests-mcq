'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, ArrowUpRight, Atom, BookOpenText, Brain, CalendarDots, Check, Circle, Clock, Flask, Leaf, ListChecks, Minus, Plus, Target, X, Heartbeat, Notebook } from '@phosphor-icons/react';
import { blueprint, topics } from '../../lib/blueprint';
import { dailyQuestion, nepalDay, recentDays, practiceStreak, validHistory, DAILY_STORAGE_KEY, DAILY_SAMPLE_COUNT, type DailyHistory } from '../../lib/daily-practice';

const subjectIcons = [Heartbeat, Leaf, Flask, Atom, Brain];
const subjectColors = ['#9b452f', '#315b43', '#655084', '#335b83', '#8d641e'];
const navLinks = [
  { href: '/#daily', label: 'Daily question' },
  { href: '/#subjects', label: 'Subjects' },
  { href: '/exam-pattern', label: 'Exam pattern' },
  { href: '/pricing', label: 'Plans' },
];
export const questions = [
  ['Which CEE programs does this cover?', 'The first release focuses on MEC CEE Group I: MBBS, BDS, BSc Nursing, BSc Midwifery, BASLP and B Perfusion Technology.'],
  ['Can I try a question without an account?', 'Yes. The daily demo question is on this page. Create a free preview account for chapter practice and saved results. No payment is required.'],
  ['Are these official CEE past questions?', 'No. The current questions are original demo samples for testing the platform. The reviewed question bank will be added later.'],
  ['How are mock exams scored?', 'The Group I blueprint uses 200 questions in 180 minutes, with +1 for a correct answer, −0.25 for a wrong answer and 0 for an unanswered question. Full mocks require enough reviewed questions in every chapter.'],
  ['Can I practice on my phone?', 'Yes. You can answer questions, mark them for review, and view your results in a mobile browser. An internet connection is required.'],
  ['Will my daily practice history follow me to another device?', 'The public daily question history stays in this browser. Signed in practice attempts are saved to your account separately.'],
  ['Can I buy a premium subscription now?', 'Not yet. The free preview is available for testing, but payment and paid subscriptions are not open.'],
  ['Is this the official MEC website?', 'No. Tests MCQ is an independent Miyo Holdings project. Check MEC notices for official examination information.'],
] as const;

function Wordmark() {
  return <Link href="/" className="lp-wordmark" aria-label="Tests MCQ home">
    <span className="lp-logo"><Target size={26} weight="bold" aria-hidden="true"/></span>
    <span><b>tests<span>mcq</span></b><small>by Miyo Holdings</small></span>
  </Link>;
}

function CTA({ children = 'Start practicing' }: { children?: ReactNode }) {
  return <Link href="/sign-up" className="lp-cta button-md">{children}<ArrowRight size={20} weight="bold" aria-hidden="true"/></Link>;
}

export function MarketingHeader() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.querySelector<HTMLElement>('a')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); menuButton.current?.focus(); }
      if (event.key === 'Tab') {
        const elements = [menuButton.current, ...Array.from(panel.current?.querySelectorAll<HTMLElement>('a,button') ?? [])].filter(Boolean) as HTMLElement[];
        const first = elements[0], last = elements[elements.length-1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    const viewport = window.matchMedia('(min-width: 761px)');
    const onResize = () => { if (viewport.matches) setOpen(false); };
    viewport.addEventListener('change', onResize);
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = old; window.removeEventListener('keydown', onKey); viewport.removeEventListener('change', onResize); };
  }, [open]);
  return <>
    <a href="#main-content" className="lp-skip">Skip to content</a>
    <header className="lp-header">
      <div className="lp-nav">
        <Wordmark/>
        <nav className="lp-nav-links" aria-label="Main navigation">
          {navLinks.map(link => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined}>{link.label}</Link>)}
        </nav>
        <div className="lp-nav-actions"><Link href="/sign-in" className="lp-signin body-5">Sign in</Link><CTA/></div>
        <button ref={menuButton} className={'lp-menu-toggle '+(open?'is-open':'')} type="button" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="lp-mobile-menu" onClick={() => setOpen(v => !v)}><span/><span/><span/></button>
      </div>
    </header>
    {open && <div ref={panel} className="lp-mobile-menu" id="lp-mobile-menu" role="dialog" aria-modal="true" aria-label="Navigation">
      <nav aria-label="Mobile navigation">{navLinks.map((link,i) => <Link style={{animationDelay: (i*60)+'ms'}} onClick={() => setOpen(false)} href={link.href} key={link.href} aria-current={path===link.href?'page':undefined}>{link.label}<ArrowUpRight size={22}/></Link>)}
      <Link href="/sign-in" onClick={() => setOpen(false)} style={{animationDelay:'240ms'}}>Sign in<ArrowUpRight size={22}/></Link>
      <Link href="/sign-up" onClick={() => setOpen(false)} className="lp-cta button-md" style={{animationDelay:'300ms'}}>Start practicing<ArrowRight size={20}/></Link></nav>
    </div>}
  </>;
}

export function MarketingFooter() {
  return <footer className="lp-footer">
    <div><Wordmark/><p className="caption-2">Independent preparation for Nepal's CEE.<br/>Not affiliated with MEC.</p></div>
    <nav aria-label="Footer navigation"><Link href="/exam-pattern">Exam pattern</Link><Link href="/faq">Help</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
  </footer>;
}

function DailyChallenge({ initialDay }: { initialDay: string }) {
  const [day, setDay] = useState(initialDay), [history, setHistory] = useState<DailyHistory>({});
  const [loaded,setLoaded] = useState(false), [storageOkay,setStorageOkay] = useState(true);
  useEffect(() => {
    const refresh = () => setDay(nepalDay());
    refresh();
    try { setHistory(validHistory(JSON.parse(localStorage.getItem(DAILY_STORAGE_KEY) ?? '{}'))); }
    catch { setStorageOkay(false); }
    setLoaded(true);
    const timer = window.setInterval(refresh, 30_000);
    const onStorage = (e: StorageEvent) => { if (e.key===DAILY_STORAGE_KEY) { try { setHistory(validHistory(JSON.parse(e.newValue??'{}'))); } catch {} } };
    window.addEventListener('storage', onStorage);
    return () => { window.clearInterval(timer); window.removeEventListener('storage', onStorage); };
  }, []);
  const q = dailyQuestion(day), selected = history[day], answered = selected !== undefined;
  const topic = topics.find(t => t.id===q.topic);
  const streak = practiceStreak(history,day);
  const dates = recentDays(day);
  function choose(i: number) {
    if (!loaded || answered) return;
    const next = {...history,[day]:i};
    setHistory(next);
    try { localStorage.setItem(DAILY_STORAGE_KEY,JSON.stringify(next)); }
    catch { setStorageOkay(false); }
  }
  const dateLabel = new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(new Date(day+'T00:00:00Z'));
  return <article id="daily" className="lp-daily" aria-labelledby="daily-title">
    <div className="lp-daily-head"><div className="lp-daily-title"><span className="lp-daily-icon"><CalendarDots size={24} weight="regular" aria-hidden="true"/></span><div><h2 id="daily-title" className="heading-6">Daily question</h2><p className="caption-2">{dateLabel} · Demo sample</p></div></div><span className="lp-subject-label caption-3">{topic?.subjectName ?? 'CEE'}</span></div>
    <div className="lp-daily-content">
      <p className="caption-4 lp-topic">{topic?.name}</p>
      <h3 className="heading-5">{q.stem}</h3>
      <fieldset className="lp-options" disabled={!loaded||answered}>
        <legend className="sr-only">Choose one answer to reveal the explanation</legend>
        {q.options.map((option,i) => {
          const correct = answered && i===q.correct, wrong = answered && selected===i && !correct;
          return <button key={i} type="button" className={'lp-choice '+(correct?'is-correct':wrong?'is-wrong':'')} aria-label={`Option ${'ABCD'[i]}: ${option}`} onClick={() => choose(i)}><span className="lp-choice-key">{'ABCD'[i]}</span><span>{option}</span>{correct?<Check size={20} weight="bold" aria-hidden="true"/>:wrong?<X size={20} weight="bold" aria-hidden="true"/>:<Circle size={16} aria-hidden="true"/>}</button>;
        })}
      </fieldset>
      <div className={'lp-feedback '+(answered?'has-answer':'')} aria-live="polite">
        {answered ? <><strong className="body-4">{selected===q.correct?'Correct answer':'Correct answer: '+q.options[q.correct]}</strong><p className="body-6">{q.explanation}</p><p className="caption-4">Come back tomorrow for the next sample.</p></> : <p className="caption-2">Choose an answer to see the explanation.</p>}
      </div>
    </div>
    <div className="lp-daily-foot">
      <div><p className="title-4">{loaded ? streak+' day'+(streak===1?'':'s')+' in a row' : 'Your practice streak'}</p><div className="lp-week" aria-label="Practice history for the last seven days">{dates.map(d => <span className={'lp-day '+(d===day?'today ':'')+(Object.hasOwn(history,d)?'done':'')} key={d} title={d} aria-label={d+(Object.hasOwn(history,d)?' completed':' not completed')}><span>{new Intl.DateTimeFormat('en-GB',{weekday:'narrow',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'))}</span>{Object.hasOwn(history,d)?<Check size={16} weight="bold"/>:<Circle size={16}/>}</span>)}</div></div>
      <span className="caption-5 lp-history-note">{storageOkay?'Saved in this browser.':'Storage unavailable. History will not persist.'}</span>
    </div>
  </article>;
}

function Reveal({children,className='',id}:{children:ReactNode;className?:string;id?:string}) {
  const ref=useRef<HTMLElement>(null);
  useEffect(() => {
    const node=ref.current;
    if(!node||!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    if(node.getBoundingClientRect().top>window.innerHeight)node.classList.add('reveal-pending');
    const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){node.classList.remove('reveal-pending');node.classList.add('reveal-visible');observer.disconnect();}},{threshold:0.12});
    observer.observe(node);return()=>observer.disconnect();
  },[]);
  return <section id={id} ref={ref} className={'lp-reveal '+className}>{children}</section>;
}

function Tagline() {
  const ref=useRef<HTMLElement>(null);
  const lines=['Know which chapters cost you marks.','Spend tomorrow practicing those.'];
  useEffect(()=>{
    const node=ref.current;
    if(!node||!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const words=Array.from(node.querySelectorAll<HTMLElement>('.lp-reveal-word'));
    node.classList.add('words-ready');
    let cancelled=false;
    let observer: IntersectionObserver;
    observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        const word=entry.target as HTMLElement;
        if(!cancelled)word.classList.add('word-visible');
        observer.unobserve(word);
      }
    },{rootMargin:'0px 0px -22% 0px',threshold:0.2});
    words.forEach(word=>observer.observe(word));
    return()=>{cancelled=true;observer.disconnect();};
  },[]);
  return <section ref={ref} className="lp-tagline">
    <div className="lp-tagline-inner"><span className="lp-tagline-mark"><Target size={48} weight="thin" aria-hidden="true"/></span>
      <h2 className="heading-2" aria-label={lines.join(' ')}>{lines.map((line,i)=><span className="lp-tagline-line" key={line} aria-hidden="true">{line.split(' ').map((word,j)=><span key={j} className="lp-reveal-word" style={{transitionDelay:((i===0?j:j+7)*70)+'ms'}}>{word}{' '}</span>)}</span>)}</h2>
    </div>
  </section>;
}

export default function Landing({initialDay}:{initialDay:string}) {
  return <div className="lp-page">
    <MarketingHeader/>
    <main id="main-content" tabIndex={-1}>
      <section className="lp-hero lp-wrap">
        <div className="lp-hero-copy">
          <p className="lp-overline caption-3"><span/> Medical entrance preparation in Nepal</p>
          <h1 className="heading-1">Prepare for CEE with a question every day.</h1>
          <p className="body-3 lp-lede">Practice by chapter, review your mistakes and get familiar with the medical entrance exam.</p>
          <div className="lp-hero-action"><CTA/><span className="caption-2">Free preview. No payment needed.</span></div>
          <div className="lp-hero-note"><Check size={18} weight="bold" aria-hidden="true"/><span className="body-6">Based on the 2026 MEC Group I blueprint.</span></div>
        </div>
        <DailyChallenge initialDay={initialDay}/>
      </section>
      <div className="lp-exam-band"><div className="lp-wrap lp-exam-inner">
        <p className="title-3">The CEE Group I exam</p>
        <div className="lp-exam-fact"><b className="heading-4">200</b><span className="caption-2">questions</span></div>
        <div className="lp-exam-fact"><b className="heading-4">180</b><span className="caption-2">minutes</span></div>
        <div className="lp-exam-fact"><b className="heading-4">−0.25</b><span className="caption-2">per wrong answer</span></div>
        <Link href="/exam-pattern" className="lp-text-link body-4">See exam pattern <ArrowUpRight size={18}/></Link>
      </div></div>
      <Reveal id="subjects" className="lp-wrap lp-section lp-subjects">
        <div className="lp-section-intro"><h2 className="heading-2">Study the chapters that count.</h2><p className="body-3">The question distribution helps you plan what to revise. Choose a subject to see its chapters and marks.</p></div>
        <div className="lp-subject-list">{blueprint.subjects.map((s,i)=>{
          const Icon=subjectIcons[i], total=s.topics.reduce((sum,t)=>sum+t[2],0);
          return <details key={s.id} className="lp-subject"><summary>
            <span className="lp-subject-icon" style={{color:subjectColors[i]}}><Icon size={28} weight="regular"/></span>
            <span className="lp-subject-name title-1">{s.name}</span>
            <span className="lp-subject-meter" aria-hidden="true"><span style={{width:total*2+'%',background:subjectColors[i]}}/></span>
            <span className="title-2 lp-marks">{total} marks</span>
            <Plus size={20} className="lp-subject-plus" aria-hidden="true"/>
          </summary><div className="lp-chapters">{s.topics.map(([id,name,weight])=><p key={id}><span>{name}</span><b>{weight}</b></p>)}</div></details>;
        })}</div>
        <Link href="/exam-pattern" className="lp-text-link body-4">View the full syllabus breakdown <ArrowUpRight size={18}/></Link>
      </Reveal>
      <Tagline/>
      <Reveal id="features" className="lp-wrap lp-section lp-study-flow">
        <div className="lp-study-copy"><h2 className="heading-2">A study routine you can repeat.</h2><p className="body-3">Start where you're struggling. See why an answer is wrong, then revisit it before your next session.</p><div className="lp-study-steps">
          <div><BookOpenText size={26} weight="regular"/><div><h3 className="heading-6">Pick a chapter</h3><p className="body-6">Focus on one topic or mix questions from several subjects.</p></div></div>
          <div><Clock size={26} weight="regular"/><div><h3 className="heading-6">Answer at your pace</h3><p className="body-6">Use untimed practice or try a timed demo with negative marking.</p></div></div>
          <div><Notebook size={26} weight="regular"/><div><h3 className="heading-6">Go back to your mistakes</h3><p className="body-6">Review explanations, bookmark a question and check your subject scores.</p></div></div>
        </div></div>
        <div className="lp-study-visual"><img src="/study-session.webp" width="1000" height="667" alt="Student writing practice answers in a notebook at a home study desk" loading="lazy"/><div className="lp-study-paper"><div className="lp-paper-top"><Notebook size={26}/><span className="caption-3">Mistake notebook</span></div><h3 className="heading-4">Review before your next test</h3><p className="body-6">An illustration of a saved practice question.</p><div className="lp-paper-question"><span className="caption-3">Physics · Mechanics</span><p className="title-3">A 2 kg object accelerates at 3 m/s². What is its net force?</p><div className="lp-paper-choice"><X size={18}/> 5 N</div><div className="lp-paper-choice correct"><Check size={18}/> 6 N</div><p className="body-6">F = ma = 2 × 3 = 6 N</p></div><span className="lp-paper-save caption-2"><ListChecks size={20}/> Sample answer review</span></div></div>
      </Reveal>
      <Reveal className="lp-wrap lp-section lp-faq" id="faq">
        <div className="lp-section-intro"><h2 className="heading-2">Questions before you start?</h2><p className="body-3">What the free preview includes, how the exam works and what is still being prepared.</p></div>
        <div className="lp-faq-list">{questions.map(([q,a])=><details key={q}><summary className="title-3">{q}<span><Plus size={20} className="lp-faq-plus"/><Minus size={20} className="lp-faq-minus"/></span></summary><p className="body-3">{a}</p></details>)}</div>
      </Reveal>
      <Reveal className="lp-wrap lp-end">
        <div><h2 className="heading-2">Make today's practice count.</h2><p className="body-3">Try the free preview, save your results and build a routine before the exam.</p></div><CTA/>
      </Reveal>
      <p className="lp-wrap lp-demo-disclaimer caption-2">The daily challenge rotates through {DAILY_SAMPLE_COUNT} original demo questions. Expert reviewed CEE content will be added later.</p>
    </main>
    <MarketingFooter/>
  </div>;
}
