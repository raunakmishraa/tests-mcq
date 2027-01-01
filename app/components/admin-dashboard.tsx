'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowsClockwise,
  CaretRight,
  CheckCircle,
  ClipboardText,
  Database,
  FileText,
  MagnifyingGlass,
  Plus,
  ShieldCheck,
  UploadSimple,
  Users,
  WarningCircle,
} from '@phosphor-icons/react';
import { blueprint, topics } from '../../lib/blueprint';
import { staffPageAllowed } from '../../lib/auth-policy';
import {
  AnimatedNumber,
  DistributionBars,
  GoalProgressRing,
  LiveSyncControl,
  StackedPipelineBar,
} from './dashboard-charts';

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

type AdminMe = {
  user: AdminUser;
  demo: boolean;
  premium: boolean;
};

type DatasetStats = {
  total: number;
  bySubject: { name: string; count: number }[];
  byLevel: { level: string; difficulty: string; count: number }[];
  bySource: { source: string; count: number }[];
  byKey: { key: string; count: number }[];
  byType: { type: string; count: number }[];
  fileName: string;
};

type LiveBankReadiness = {
  mockReady: boolean;
  exactMockReady: boolean;
  totalQuestions: number;
  chaptersReady: number;
  totalChapters: number;
  usedSubjectFill: boolean;
  shortChapters: { id: string; name: string; subject: string; weight: number; have: number }[];
  subjectCounts: { id: string; name: string; weight: number; have: number }[];
};

type LiveBankInfo = {
  source: string;
  sourceLabel: string;
  syncedAt: string | null;
  warning?: string | null;
  readiness: LiveBankReadiness | null;
};

type SheetStatusInfo = {
  mode: string;
  serviceConfigured: boolean;
  serviceReady: boolean;
  sheetId: string;
  range: string;
  csvConfigured: boolean;
  liveSheetConfigured: boolean;
  cacheSeconds: number;
  lastSyncedAt: string | null;
  lastCount: number | null;
};

type AdminOverviewData = {
  counts: { status: string; count: number }[];
  reports: { id: string; question_id?: string; reason: string; status: string }[];
  ready: { topic: string; count: number }[];
  byDifficulty?: { difficulty: string; count: number }[];
  byTopic?: { topic: string; count: number }[];
  recentImports?: { range_name: string; imported: number; skipped: number; created_at: string }[];
  learners: number;
  dataset?: DatasetStats | null;
  liveBank?: LiveBankInfo | null;
  sheetStatus?: SheetStatusInfo | null;
  updatedAt?: string;
};

export type AdminQuestion = {
  id: string;
  topic: string;
  stem: string;
  options: string[];
  correct: number;
  explanation: string;
  source: string;
  license: string;
  difficulty: string;
  demo: boolean;
  status: string;
  author_id: string | null;
  question_code?: string | null;
  subject?: string | null;
  subtopic?: string | null;
  question_type?: string | null;
  source_item?: string | null;
  level?: string | null;
};

type CeePreviewItem = {
  questionCode: string;
  subject: string;
  subtopic: string;
  topic: string;
  stem: string;
  options: string[];
  correct: number;
  explanation: string;
  level: string;
  difficulty: string;
  questionType: string;
  source: string;
};

async function apiJson<T = any>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const res = await fetch('/api/v1/' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    cache: 'no-store',
  });
  const value = await res.json();
  if (!res.ok) throw Error(value.error || 'Request failed');
  return value;
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-NP', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Kathmandu',
  });

function usePolled<T>(path: string, intervalMs = 15000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const value = await apiJson<T>(path);
        setData(value);
        setError('');
        setUpdatedAt(Date.now());
      } catch (e) {
        if (!silent) setError((e as Error).message);
      } finally {
        setRefreshing(false);
      }
    },
    [path]
  );

  useEffect(() => {
    setData(null);
    void load(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, intervalMs);
    const onFocus = () => void load(true);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [load, intervalMs]);

  return { data, error, updatedAt, refreshing, reload: () => load(false) };
}

function NoticeBox({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return (
    <div className={'notice ' + (error ? 'error' : '')} role={error ? 'alert' : 'status'}>
      {error ? <WarningCircle size={18} /> : <ShieldCheck size={18} />}
      <span>{children}</span>
    </div>
  );
}

const LEVEL_COLORS: Record<string, string> = {
  Basic: '#16A34A',
  Standard: '#FF4D00',
  Advanced: '#EA580C',
  easy: '#16A34A',
  medium: '#FF4D00',
  hard: '#DC2626',
};

const SUBJECT_COLORS: Record<string, string> = {
  Physics: '#FF4D00',
  Chemistry: '#F97316',
  Botany: '#16A34A',
  Zoology: '#0EA5E9',
  MAT: '#8B5CF6',
};

export function AdminOverviewPanel({ me }: { me: AdminMe }) {
  const canImport = staffPageAllowed(me.user.role, 'import');
  const { data, error, updatedAt, refreshing, reload } =
    usePolled<AdminOverviewData>('admin/overview', 15000);
  const [refreshingSheet, setRefreshingSheet] = useState(false);
  const [sheetMsg, setSheetMsg] = useState('');
  const [sheetErr, setSheetErr] = useState('');

  async function refreshSheetCache() {
    setRefreshingSheet(true);
    setSheetMsg('');
    setSheetErr('');
    try {
      const r = await apiJson<{ refreshed: boolean; sourceLabel?: string; count?: number }>(
        'admin/sheets/refresh',
        'POST',
        { courseId: 'cee' }
      );
      setSheetMsg(
        r.refreshed
          ? `Refreshed ${r.count ?? 0} questions from ${r.sourceLabel ?? 'live source'}.`
          : 'Live bank cache cleared (reading from Supabase database).'
      );
      await reload();
    } catch (e) {
      setSheetErr((e as Error).message);
    } finally {
      setRefreshingSheet(false);
    }
  }

  if (error && !data) return <NoticeBox error>{error}</NoticeBox>;
  if (!data) {
    return (
      <div className="panel workspace-skeleton" role="status" aria-label="Loading admin overview">
        <span />
        <span />
        <span />
      </div>
    );
  }

  const count = (status: string) => data.counts.find(c => c.status === status)?.count ?? 0;
  const published = count('published');
  const inReview = count('in_review');
  const approved = count('approved');
  const draft = count('draft');
  const liveReady = data.liveBank?.readiness ?? null;
  const readyChapters = liveReady
    ? liveReady.chaptersReady
    : topics.filter(t => (data.ready.find(q => q.topic === t.id)?.count ?? 0) >= t.weight).length;
  const totalChapters = liveReady ? liveReady.totalChapters : topics.length;
  const readinessPct = totalChapters > 0 ? Math.round((readyChapters / totalChapters) * 100) : 0;

  const bySubjectTotals = blueprint.subjects.map(s => {
    const chapterIds = new Set<string>(s.topics.map(t => t[0]));
    const dbCount = (data.byTopic ?? [])
      .filter(t => chapterIds.has(t.topic))
      .reduce((acc, t) => acc + t.count, 0);
    const datasetCount = data.dataset?.bySubject.find(
      x => x.name.toLowerCase() === s.id || x.name.toLowerCase() === s.name.toLowerCase()
    )?.count;
    return {
      label: s.name,
      count: dbCount > 0 ? dbCount : (datasetCount ?? 0),
      hint: dbCount > 0 ? 'in bank' : 'in PEA-CEE-1000',
      color: SUBJECT_COLORS[s.name] ?? 'var(--brand)',
    };
  });

  const levelItems = (data.byDifficulty?.length
    ? [
        {
          label: 'Basic (easy)',
          count: data.byDifficulty.find(d => d.difficulty === 'easy')?.count ?? 0,
          color: '#16A34A',
        },
        {
          label: 'Standard (medium)',
          count: data.byDifficulty.find(d => d.difficulty === 'medium')?.count ?? 0,
          color: '#FF4D00',
        },
        {
          label: 'Advanced (hard)',
          count: data.byDifficulty.find(d => d.difficulty === 'hard')?.count ?? 0,
          color: '#DC2626',
        },
      ]
    : (data.dataset?.byLevel ?? []).map(l => ({
        label: l.level,
        count: l.count,
        color: LEVEL_COLORS[l.level] ?? '#FF4D00',
      })));

  return (
    <div className="dashboard-flow">
      <div className="heading">
        <div>
          <h1>Content operations</h1>
          <p>Live question bank readiness, editorial pipeline, and CEE dataset status.</p>
        </div>
        <div className="ws-heading-actions">
          <LiveSyncControl updatedAt={updatedAt} onRefresh={() => void reload()} refreshing={refreshing} />
          {canImport && (
            <Link className="btn primary" href="/admin/import">
              <UploadSimple size={16} weight="bold" />
              Import bank
            </Link>
          )}
        </div>
      </div>

      {data.liveBank && (
        <section className="panel ws-card ws-dataset-banner">
          <div className="ws-dataset-banner-info">
            <div className="task-icon">
              <Database size={21} />
            </div>
            <div>
              <div className="ws-inline-badges">
                <h2>{data.liveBank.sourceLabel}</h2>
                {liveReady && (
                  <span className="soft-label">
                    {liveReady.totalQuestions.toLocaleString('en-US')} MCQs
                  </span>
                )}
                <span className="soft-label">
                  {liveReady?.mockReady
                    ? liveReady.usedSubjectFill
                      ? 'Mock ready (subject-filled)'
                      : 'Mock ready'
                    : data.liveBank.warning
                      ? 'Error'
                      : 'Short'}
                </span>
                {data.sheetStatus && (
                  <span className="soft-label">
                    mode: {data.sheetStatus.mode} · TTL {data.sheetStatus.cacheSeconds}s
                  </span>
                )}
              </div>
              <p>
                {data.liveBank.warning
                  ? data.liveBank.warning
                  : data.liveBank.source === 'google-sheet'
                    ? 'Practice and mock tests fetch directly from your connected Google Sheet without importing into Supabase.'
                    : 'Serving the built-in PEA-CEE-1000 fallback bank. Connect GOOGLE_SHEET_ID or GOOGLE_SHEET_CSV_URL to switch to your live Sheet.'}
              </p>
            </div>
          </div>
          {canImport && (
            <div className="actions">
              <button
                type="button"
                className="btn secondary"
                disabled={refreshingSheet}
                onClick={refreshSheetCache}
              >
                <ArrowsClockwise size={16} />
                {refreshingSheet ? 'Refreshing…' : 'Refresh Sheet'}
              </button>
              <Link className="btn secondary" href="/admin/sheets">
                Configure
              </Link>
            </div>
          )}
        </section>
      )}
      {sheetErr && <NoticeBox error>{sheetErr}</NoticeBox>}
      {sheetMsg && <NoticeBox>{sheetMsg}</NoticeBox>}

      <div className="ws-kpi-grid ws-kpi-4">
        <div className="panel ws-kpi-card">
          <div className="ws-kpi-top">
            <span>Published</span>
            <CheckCircle size={18} className="ws-kpi-icon" />
          </div>
          <strong><AnimatedNumber value={published} /></strong>
          <small>Visible to students</small>
        </div>
        <div className="panel ws-kpi-card">
          <div className="ws-kpi-top">
            <span>In review</span>
            <ClipboardText size={18} className="ws-kpi-icon" />
          </div>
          <strong><AnimatedNumber value={inReview} /></strong>
          <small>Awaiting independent check</small>
        </div>
        <div className="panel ws-kpi-card">
          <div className="ws-kpi-top">
            <span>Drafts</span>
            <FileText size={18} className="ws-kpi-icon" />
          </div>
          <strong><AnimatedNumber value={draft} /></strong>
          <small>Unpublished items</small>
        </div>
        <div className="panel ws-kpi-card">
          <div className="ws-kpi-top">
            <span>Students</span>
            <Users size={18} className="ws-kpi-icon" />
          </div>
          <strong><AnimatedNumber value={data.learners} /></strong>
          <small>Active student accounts</small>
        </div>
      </div>

      <div className="study-overview-grid">
        <section className="panel ws-card">
          <div className="split">
            <div>
              <h2>Editorial pipeline</h2>
              <p>Track questions from draft import to independent publication.</p>
            </div>
            <Link className="textlink" href="/admin/review">
              Review queue <ArrowRight size={15} />
            </Link>
          </div>
          <StackedPipelineBar
            segments={[
              { label: 'Draft', count: draft, color: '#737373' },
              { label: 'In review', count: inReview, color: '#F59E0B' },
              { label: 'Approved', count: approved, color: '#0EA5E9' },
              { label: 'Published', count: published, color: '#FF4D00' },
            ]}
          />
          <div className="ws-quick-links">
            <Link href="/admin/questions" className="editorial-row">
              <span>Manage question bank</span>
              <strong>{draft + inReview + approved + published}</strong>
              <CaretRight size={16} />
            </Link>
            <Link href="/admin/review" className="editorial-row">
              <span>Pending independent review</span>
              <strong>{inReview}</strong>
              <CaretRight size={16} />
            </Link>
          </div>
        </section>

        <section className="study-today admin-coverage ws-card">
          <div className="split">
            <div>
              <span className="soft-label">Mock readiness</span>
              <h2>{readyChapters} / {totalChapters} chapters</h2>
              <p>
                {liveReady?.mockReady
                  ? liveReady.usedSubjectFill
                    ? 'Ready for 200-question mocks using same-subject fill for short chapters.'
                    : 'Every chapter meets its official blueprint weight.'
                  : 'Chapters meeting blueprint weight with reviewed non-demo items.'}
              </p>
            </div>
            <GoalProgressRing percent={readinessPct} size={84} label="ready" />
          </div>
          <Link className="btn secondary" href="/admin/courses">
            Manage blueprints <ArrowRight size={16} />
          </Link>
        </section>
      </div>

      <div className="study-overview-grid performance-grid">
        <section className="panel ws-card">
          <div className="split">
            <div>
              <h2>Subject distribution</h2>
              <p>Question count across the 5 CEE Group I subjects.</p>
            </div>
            <span className="soft-label">
              {bySubjectTotals.reduce((a, b) => a + b.count, 0).toLocaleString('en-US')} total
            </span>
          </div>
          <DistributionBars items={bySubjectTotals} />
        </section>

        <section className="panel ws-card">
          <div className="split">
            <div>
              <h2>Toughness mix</h2>
              <p>Balance between Basic, Standard, and Advanced items.</p>
            </div>
          </div>
          <DistributionBars items={levelItems} />
        </section>
      </div>

      {data.dataset && canImport && (
        <section className="panel ws-card ws-dataset-banner">
          <div className="ws-dataset-banner-info">
            <div className="task-icon">
              <Database size={21} />
            </div>
            <div>
              <div className="ws-inline-badges">
                <h2>PEA-CEE-1000 ready to sync</h2>
                <span className="soft-label">{data.dataset.total} MCQs</span>
              </div>
              <p>
                Structured dataset with question codes, subject, subtopic, options, answer key,
                explanation, and toughness level.
              </p>
            </div>
          </div>
          <div className="actions">
            <Link className="btn secondary" href="/admin/sheets">
              Google Sheets
            </Link>
            <Link className="btn primary" href="/admin/import">
              Inspect & import <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      )}

      <div className="two-grid">
        <section className="panel ws-card">
          <h2>Recent imports</h2>
          {data.recentImports?.length ? (
            <div className="ws-compact-list">
              {data.recentImports.map((imp, idx) => (
                <div className="topic-row split" key={idx}>
                  <span>
                    <b>{imp.range_name}</b>
                    <small>{fmtDate(imp.created_at)}</small>
                  </span>
                  <span className="soft-label">
                    {imp.imported} added · {imp.skipped} skipped
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No imports recorded yet.</p>
          )}
        </section>

        <section className="panel ws-card">
          <h2>Student reports</h2>
          {data.reports.length ? (
            <div className="ws-compact-list">
              {data.reports.slice(0, 6).map(rep => (
                <div className="topic-row split" key={rep.id}>
                  <span>{rep.reason}</span>
                  <span className="status draft">{rep.status}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No open question reports.</p>
          )}
        </section>
      </div>
    </div>
  );
}

export function CeeDatasetSyncPanel({
  courseId,
  demoEnabled,
  onImported,
}: {
  courseId: string;
  demoEnabled: boolean;
  onImported?: () => void;
}) {
  const [subject, setSubject] = useState('all');
  const [level, setLevel] = useState('all');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [license, setLicense] = useState('Original / PEA-CEE-1000 editorial set');
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [data, setData] = useState<{
    items: CeePreviewItem[];
    total: number;
    page: number;
    pageSize: number;
    stats: DatasetStats;
  } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      subject,
      level,
      q: debounced,
      page: String(page),
      pageSize: '10',
    });
    apiJson('admin/dataset/cee?' + params)
      .then(v => {
        if (active) setData(v);
      })
      .catch(e => {
        if (active) setErr((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, [subject, level, debounced, page]);

  async function importSelection() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await apiJson('admin/dataset/cee', 'POST', {
        courseId,
        subject,
        level,
        demo: demoEnabled ? demo : false,
        license,
      });
      setMsg(
        `Imported ${res.imported} draft question${res.imported === 1 ? '' : 's'} (${res.skipped} duplicate${res.skipped === 1 ? '' : 's'} skipped).`
      );
      onImported?.();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel ws-card">
      <div className="split">
        <div>
          <div className="ws-inline-badges">
            <h2>PEA-CEE-1000 dataset</h2>
            {data && <span className="soft-label">{data.stats.total} verified rows</span>}
          </div>
          <p>
            Configured with question codes, subjects, subtopics, options, answer keys,
            explanations, and toughness levels.
          </p>
        </div>
        <a href="/assets/aistudio/PEA-CEE-1000_37b3203e" download="PEA-CEE-1000.csv" className="btn secondary">
          Download CSV
        </a>
      </div>

      {data && (
        <div className="ws-dataset-summary">
          <div className="ws-mini-chips">
            {data.stats.bySubject.map(s => (
              <button
                key={s.name}
                type="button"
                className={'ws-filter-chip ' + (subject === s.name ? 'is-active' : '')}
                onClick={() => {
                  setSubject(prev => (prev === s.name ? 'all' : s.name));
                  setPage(1);
                }}
              >
                <span>{s.name}</span>
                <b>{s.count}</b>
              </button>
            ))}
          </div>
          <div className="ws-mini-chips">
            {data.stats.byLevel.map(l => (
              <button
                key={l.level}
                type="button"
                className={'ws-filter-chip ' + (level === l.level ? 'is-active' : '')}
                onClick={() => {
                  setLevel(prev => (prev === l.level ? 'all' : l.level));
                  setPage(1);
                }}
              >
                <span>{l.level}</span>
                <b>{l.count}</b>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="filters">
        <label className="search">
          <MagnifyingGlass size={17} />
          <input
            placeholder="Search by code (PHY-001), subtopic, or question…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </label>
        <select
          aria-label="Filter by subject"
          value={subject}
          onChange={e => {
            setSubject(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All subjects</option>
          {['Physics', 'Chemistry', 'Botany', 'Zoology', 'MAT'].map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by toughness level"
          value={level}
          onChange={e => {
            setLevel(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All levels</option>
          {['Basic', 'Standard', 'Advanced'].map(l => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
      </div>

      <div className="ws-import-controls">
        <label>
          License / provenance label
          <input value={license} onChange={e => setLicense(e.target.value)} />
        </label>
        {demoEnabled && (
          <label className="checkline">
            <input type="checkbox" checked={demo} onChange={e => setDemo(e.target.checked)} />
            Mark as demo sample
          </label>
        )}
        <button
          type="button"
          className="btn primary"
          disabled={busy || !data || data.total === 0}
          onClick={importSelection}
        >
          {busy
            ? 'Importing…'
            : `Import ${data ? data.total : ''} ${subject === 'all' && level === 'all' ? 'as drafts' : 'matching drafts'}`}
        </button>
      </div>

      {err && <NoticeBox error>{err}</NoticeBox>}
      {msg && <NoticeBox>{msg}</NoticeBox>}

      {data && (
        <div className="question-list">
          {data.items.map(item => (
            <details key={item.questionCode || item.stem}>
              <summary>
                <div className="ws-q-head">
                  <div className="ws-q-badges">
                    <span className="ws-code-badge">{item.questionCode}</span>
                    <span className="ws-meta-pill">{item.subject}</span>
                    <span className="ws-meta-text">{item.subtopic}</span>
                  </div>
                  <b>{item.stem}</b>
                </div>
                <span className={'ws-level-badge level-' + item.level.toLowerCase()}>
                  {item.level}
                </span>
              </summary>
              <div className="review-detail">
                {item.options.map((opt, idx) => (
                  <div key={idx} className={idx === item.correct ? 'correct-text' : ''}>
                    {'ABCD'[idx]}. {opt}
                  </div>
                ))}
                <p className="ws-exp-box">
                  <b>Explanation:</b> {item.explanation}
                </p>
                <small>
                  Key: {'ABCD'[item.correct]} · Blueprint chapter: {item.topic} · Source:{' '}
                  {item.source} · Type: {item.questionType}
                </small>
              </div>
            </details>
          ))}
          <div className="split bank-pagination">
            <span className="muted">
              {data.total} matching · Page {page} of{' '}
              {Math.max(1, Math.ceil(data.total / data.pageSize))}
            </span>
            <div className="actions">
              <button
                type="button"
                className="btn secondary"
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn secondary"
                disabled={page * data.pageSize >= data.total}
                onClick={() => setPage(p => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
