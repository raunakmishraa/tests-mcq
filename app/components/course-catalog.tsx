'use client';

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  Heartbeat,
  Atom,
  Briefcase,
  Buildings,
  GraduationCap,
  Code,
  Wrench,
  MagnifyingGlass,
  BookOpenText,
  CaretDown,
  GraduationCap as CourseIcon,
} from '@phosphor-icons/react';
import { courses, type Course } from '../../lib/courses';
import {
  EXAM_FIELDS,
  TRACK_ORDER,
  classifyCourse,
  groupCoursesBySector,
  type ExamFieldId,
} from '../../lib/course-categories';

const categoryIcons: Record<string, typeof BookOpenText> = {
  'Medical & Health': Heartbeat,
  Engineering: Atom,
  'IT & Computing': Code,
  Management: Briefcase,
  'Technical / Vocational': Wrench,
  'Civil Service / Public': Buildings,
  Medical: Heartbeat,
  'Public service': Buildings,
  'School & scholarship': GraduationCap,
};

export function CourseCard({ course, workspace = false }: { course: Course; workspace?: boolean }) {
  const Icon = categoryIcons[course.category] ?? BookOpenText;
  const available = course.status === 'available';
  const { track } = classifyCourse(course);
  return (
    <div className={'course-card-outer ' + (available ? 'is-active' : '')}>
      <Link
        href={workspace && available ? '/app/courses/' + course.id : '/courses/' + course.id}
        className={'course-card ' + (available ? 'course-card-active' : '')}
        aria-label={course.name + (available ? ', live' : ', coming soon')}
      >
        <div className="course-card-top">
          <div className="course-card-head">
            <span className="course-icon">
              <Icon size={20} aria-hidden="true" />
            </span>
            <div className="course-category-stack">
              <span className="course-category">{course.category}</span>
              <span className="course-track">{track}</span>
            </div>
          </div>
          <span className={'course-status ' + (available ? 'available' : 'upcoming')}>
            {available ? 'Live' : 'Coming soon'}
          </span>
        </div>
        <h3 className="course-card-title">{course.name}</h3>
        <div className="course-card-foot">
          <span className="course-card-meta">
            {course.formatSummary ?? (available ? 'Start practice' : 'View syllabus')}
          </span>
          {available ? <ArrowRight size={15} aria-hidden="true" /> : <ArrowUpRight size={15} aria-hidden="true" />}
        </div>
      </Link>
    </div>
  );
}

export function usePublicCourses(initial: readonly Course[] = courses) {
  const [catalog, setCatalog] = useState(initial);
  useEffect(() => {
    let active = true;
    fetch('/api/v1/courses', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(v => {
        if (active && v?.courses?.length) setCatalog(v.courses);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return catalog;
}

export function CourseDropdown({
  catalog,
  workspace = false,
  admin = false,
  onNavigate,
}: {
  catalog: readonly Course[];
  workspace?: boolean;
  admin?: boolean;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [trackFilter, setTrackFilter] = useState<'All' | (typeof TRACK_ORDER)[number]>('All');
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | null>(null);

  const filteredCatalog =
    trackFilter === 'All'
      ? catalog
      : catalog.filter(c => classifyCourse(c).track === trackFilter);
  const grouped = groupCoursesBySector(filteredCatalog);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('click', closeOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', closeOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  const base = admin ? '/admin/courses' : workspace ? '/app/courses' : '/courses';
  const close = () => {
    setOpen(false);
    onNavigate?.();
  };

  const courseHref = (c: Course) =>
    (admin ? base : workspace && c.status === 'available' ? base : '/courses') + '/' + c.id;

  const isInline = workspace || !!onNavigate;

  const onEnter = () => {
    if (isInline) return;
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setOpen(true);
  };

  const onLeave = () => {
    if (isInline) return;
    closeTimer.current = window.setTimeout(() => setOpen(false), 160);
  };

  return (
    <div
      ref={root}
      className={'course-dropdown ' + (workspace ? 'workspace-dropdown' : '')}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <div className="course-dropdown-trigger">
        <Link href={base} onClick={close}>
          {workspace && <CourseIcon size={19} aria-hidden="true" />}
          Courses
        </Link>
        <button
          ref={button}
          type="button"
          aria-label="Toggle courses menu"
          aria-expanded={open}
          onClick={() => setOpen(v => !v)}
        >
          <CaretDown size={14} className={'course-caret ' + (open ? 'is-open' : '')} aria-hidden="true" />
        </button>
      </div>

      {open && (
        <div
          className={isInline ? 'course-grid-menu is-inline' : 'course-grid-menu'}
          role="menu"
          aria-label="Courses categorized by sector and exam type"
        >
          <div className="course-menu-bar">
            <div className="course-menu-tabs" role="tablist" aria-label="Filter menu by exam type">
              <button
                type="button"
                role="tab"
                aria-selected={trackFilter === 'All'}
                className={'course-menu-tab ' + (trackFilter === 'All' ? 'is-active' : '')}
                onClick={() => setTrackFilter('All')}
              >
                All
              </button>
              {TRACK_ORDER.map(track => (
                <button
                  key={track}
                  type="button"
                  role="tab"
                  aria-selected={trackFilter === track}
                  className={'course-menu-tab ' + (trackFilter === track ? 'is-active' : '')}
                  onClick={() => setTrackFilter(track)}
                >
                  {track}
                </button>
              ))}
            </div>
            <Link href={base} className="course-menu-all" onClick={close}>
              {admin ? 'Manage' : 'All courses'}
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>

          <div className="course-menu-sectors">
            {grouped.map(group => {
              const Icon = categoryIcons[group.label] ?? BookOpenText;
              return (
                <div key={group.id} className="course-menu-sector">
                  <div className="course-menu-sector-head">
                    <Icon size={14} aria-hidden="true" />
                    <span>{group.label}</span>
                  </div>
                  <div className="course-menu-links">
                    {group.courses.map(({ course: c }) => {
                      const live = c.status === 'available';
                      return (
                        <Link
                          key={c.id}
                          href={courseHref(c)}
                          role="menuitem"
                          className="course-menu-link"
                          onClick={close}
                        >
                          <span>{c.name}</span>
                          <span className={'course-menu-state ' + (live ? 'is-live' : '')}>
                            {live ? 'Live' : 'Soon'}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function CourseGrid({
  workspace = false,
  featured = false,
  initial,
}: {
  workspace?: boolean;
  featured?: boolean;
  initial?: readonly Course[];
}) {
  const catalog = usePublicCourses(initial);
  const [query, setQuery] = useState('');
  const [field, setField] = useState<'all' | ExamFieldId>('all');
  const [track, setTrack] = useState<string>('All');

  useEffect(() => {
    if (featured) return;
    const params = new URLSearchParams(window.location.search);
    const f = params.get('field');
    const t = params.get('track');
    if (f && EXAM_FIELDS.some(x => x.id === f)) setField(f as ExamFieldId);
    if (t && TRACK_ORDER.includes(t as (typeof TRACK_ORDER)[number])) setTrack(t);
  }, [featured]);

  const list = featured
    ? catalog.slice(0, 6)
    : catalog.filter(c => {
        const cls = classifyCourse(c);
        const matchField = field === 'all' || cls.field === field;
        const matchTrack = track === 'All' || cls.track === track;
        const syllabusText = (c.syllabus ?? [])
          .flatMap(s => [s.name, ...s.chapters.map(ch => ch.name)])
          .join(' ');
        const matchQuery = [
          c.name,
          c.shortName,
          c.category,
          cls.track,
          c.authority ?? '',
          c.description,
          syllabusText,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        return matchField && matchTrack && matchQuery;
      });

  return (
    <div className="course-catalog">
      {!featured && (
        <div className="course-filter-bar">
          <div className="course-field-tabs" role="tablist" aria-label="Filter by exam sector">
            <button
              type="button"
              role="tab"
              aria-selected={field === 'all'}
              className={'course-field-tab ' + (field === 'all' ? 'is-active' : '')}
              onClick={() => setField('all')}
            >
              All sectors
            </button>
            {EXAM_FIELDS.map(f => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={field === f.id}
                className={'course-field-tab ' + (field === f.id ? 'is-active' : '')}
                onClick={() => setField(f.id)}
              >
                {f.shortLabel}
              </button>
            ))}
          </div>

          <div className="course-filters">
            <label className="course-search">
              <MagnifyingGlass size={18} aria-hidden="true" />
              <input
                placeholder="Search exam, authority, subject, or chapter"
                aria-label="Search courses"
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </label>
            <label className="course-select">
              <span className="sr-only">Filter by exam type</span>
              <select value={track} onChange={e => setTrack(e.target.value)}>
                <option value="All">All exam types</option>
                {TRACK_ORDER.map(t => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      <div className="course-grid">
        {list.map(c => (
          <CourseCard key={c.id} course={c} workspace={workspace} />
        ))}
      </div>

      {!list.length && (
        <div className="course-empty">
          <BookOpenText size={28} aria-hidden="true" />
          <p>No courses match your current filters.</p>
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              setQuery('');
              setField('all');
              setTrack('All');
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
