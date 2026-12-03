import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Download,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { SubjectCard } from './components/SubjectCard';
import { SubjectModal } from './components/SubjectModal';
import { SummaryCards } from './components/SummaryCards';
import { createSampleSubjects } from './data/sampleSubjects';
import {
  createSubjectOnServer,
  deleteSubjectOnServer,
  fetchSubjectsFromServer,
  replaceSubjectsOnServer,
  updateSubjectOnServer,
} from './services/subjectsApi';
import {
  calculateSubjectStats,
  FilterTab,
  getOverallSummary,
  SortOption,
  Subject,
  SubjectFormData,
  ThemeMode,
} from './types/attendance';

const STORAGE_KEYS = {
  SUBJECTS: 'attend75_subjects_v1',
  THEME: 'attend75_theme_v1',
} as const;

function loadStoredSubjects(): Subject[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SUBJECTS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is Subject => {
      return (
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Subject).id === 'string' &&
        typeof (item as Subject).name === 'string' &&
        typeof (item as Subject).code === 'string' &&
        typeof (item as Subject).attended === 'number' &&
        typeof (item as Subject).total === 'number' &&
        (item as Subject).total >= 0 &&
        (item as Subject).attended >= 0 &&
        (item as Subject).attended <= (item as Subject).total
      );
    });
  } catch {
    return [];
  }
}

function loadInitialTheme(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.THEME);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Fallback to light mode if storage is unavailable
  }
  return 'light';
}

function generateSubjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `subj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface ToastState {
  message: string;
  previousSubjects?: Subject[];
  isError?: boolean;
}

export default function App() {
  const [subjects, setSubjects] = useState<Subject[]>(() => loadStoredSubjects());
  const [isCloudEnabled, setIsCloudEnabled] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => loadInitialTheme());
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');

  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [isSampleConfirmOpen, setIsSampleConfirmOpen] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (nextToast: ToastState) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(nextToast);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5000);
  };

  // Load from Supabase via Express proxy when configured
  useEffect(() => {
    let cancelled = false;

    fetchSubjectsFromServer()
      .then((result) => {
        if (cancelled) return;
        setCloudError(result.warning ?? null);
        setIsCloudEnabled(result.configured);
        if (result.configured) {
          if (result.subjects.length > 0) {
            setSubjects(result.subjects);
          } else {
            const localSubjects = loadStoredSubjects();
            if (localSubjects.length > 0) {
              replaceSubjectsOnServer(localSubjects).catch((err: Error) => {
                if (!cancelled) setCloudError(err.message);
              });
            } else {
              setSubjects([]);
            }
          }
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to connect to Supabase. Changes are being saved locally.';
        setCloudError(message);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist subjects automatically to localStorage as local cache/fallback
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [subjects]);

  // Sync theme class with <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleUndo = () => {
    if (!toast?.previousSubjects) return;
    const restored = toast.previousSubjects;
    const currentSnapshot = subjects;
    setSubjects(restored);
    setToast(null);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }

    if (isCloudEnabled) {
      replaceSubjectsOnServer(restored).catch((err: Error) => {
        setSubjects(currentSnapshot);
        showToast({ message: err.message, isError: true });
      });
    }
  };

  const summary = useMemo(() => getOverallSummary(subjects), [subjects]);

  const filteredAndSortedSubjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = subjects.filter((subject) => {
      const stats = calculateSubjectStats(subject);
      if (activeFilter === 'on-track' && !stats.isOnTrack) return false;
      if (activeFilter === 'low' && stats.isOnTrack) return false;

      if (query) {
        const matchesName = subject.name.toLowerCase().includes(query);
        const matchesCode = subject.code.toLowerCase().includes(query);
        if (!matchesName && !matchesCode) return false;
      }

      return true;
    });

    if (sortBy === 'default') return filtered;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      const pctA = calculateSubjectStats(a).percentage;
      const pctB = calculateSubjectStats(b).percentage;
      return sortBy === 'lowest' ? pctA - pctB : pctB - pctA;
    });
  }, [subjects, searchQuery, activeFilter, sortBy]);

  const handleOpenCreate = () => {
    setEditingSubject(null);
    setIsSubjectModalOpen(true);
  };

  const handleOpenEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setIsSubjectModalOpen(true);
  };

  const handleSaveSubject = (formData: SubjectFormData) => {
    const now = Date.now();
    const snapshot = subjects;

    if (editingSubject) {
      const targetId = editingSubject.id;
      setSubjects((prev) =>
        prev.map((item) =>
          item.id === targetId
            ? {
                ...item,
                name: formData.name,
                code: formData.code,
                attended: formData.attended,
                total: formData.total,
                updatedAt: now,
              }
            : item
        )
      );

      if (isCloudEnabled) {
        updateSubjectOnServer(targetId, formData).catch((err: Error) => {
          setSubjects(snapshot);
          showToast({ message: err.message, isError: true });
        });
      }
    } else {
      const newId = generateSubjectId();
      const newSubject: Subject = {
        id: newId,
        name: formData.name,
        code: formData.code,
        attended: formData.attended,
        total: formData.total,
        updatedAt: now,
      };
      setSubjects((prev) => [newSubject, ...prev]);

      if (isCloudEnabled) {
        createSubjectOnServer(newId, formData).catch((err: Error) => {
          setSubjects(snapshot);
          showToast({ message: err.message, isError: true });
        });
      }
    }

    setIsSubjectModalOpen(false);
    setEditingSubject(null);
  };

  const handleMarkAttended = (id: string) => {
    const snapshot = subjects;
    const target = subjects.find((s) => s.id === id);
    if (!target) return;

    const updatedPayload: SubjectFormData = {
      name: target.name,
      code: target.code,
      attended: target.attended + 1,
      total: target.total + 1,
    };

    setSubjects((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              attended: updatedPayload.attended,
              total: updatedPayload.total,
              updatedAt: Date.now(),
            }
          : item
      )
    );
    showToast({ message: `Marked attended for ${target.code}`, previousSubjects: snapshot });

    if (isCloudEnabled) {
      updateSubjectOnServer(id, updatedPayload).catch((err: Error) => {
        setSubjects(snapshot);
        showToast({ message: err.message, isError: true });
      });
    }
  };

  const handleMarkMissed = (id: string) => {
    const snapshot = subjects;
    const target = subjects.find((s) => s.id === id);
    if (!target) return;

    const updatedPayload: SubjectFormData = {
      name: target.name,
      code: target.code,
      attended: target.attended,
      total: target.total + 1,
    };

    setSubjects((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              total: updatedPayload.total,
              updatedAt: Date.now(),
            }
          : item
      )
    );
    showToast({ message: `Marked missed for ${target.code}`, previousSubjects: snapshot });

    if (isCloudEnabled) {
      updateSubjectOnServer(id, updatedPayload).catch((err: Error) => {
        setSubjects(snapshot);
        showToast({ message: err.message, isError: true });
      });
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingSubject) return;
    const snapshot = subjects;
    const targetId = deletingSubject.id;
    const removedName = deletingSubject.name;

    setSubjects((prev) => prev.filter((item) => item.id !== targetId));
    setDeletingSubject(null);
    showToast({ message: `Removed ${removedName}`, previousSubjects: snapshot });

    if (isCloudEnabled) {
      deleteSubjectOnServer(targetId).catch((err: Error) => {
        setSubjects(snapshot);
        showToast({ message: err.message, isError: true });
      });
    }
  };

  const applySampleSubjects = (snapshot: Subject[]) => {
    const sample = createSampleSubjects();
    setSubjects(sample);
    setActiveFilter('all');
    setSearchQuery('');
    showToast({ message: 'Loaded sample subjects', previousSubjects: snapshot });

    if (isCloudEnabled) {
      replaceSubjectsOnServer(sample).catch((err: Error) => {
        setSubjects(snapshot);
        showToast({ message: err.message, isError: true });
      });
    }
  };

  const handleLoadSampleDataClick = () => {
    if (subjects.length === 0) {
      applySampleSubjects([]);
      return;
    }
    setIsSampleConfirmOpen(true);
  };

  const handleConfirmLoadSample = () => {
    const snapshot = subjects;
    setIsSampleConfirmOpen(false);
    applySampleSubjects(snapshot);
  };

  const filterTabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: summary.totalSubjects },
    { id: 'on-track', label: 'On Track', count: summary.onTrackCount },
    { id: 'low', label: 'Low Attendance', count: summary.lowCount },
  ];

  const hasActiveFilters = searchQuery.trim().length > 0 || activeFilter !== 'all';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-stone-900 dark:bg-[#0B0D11] dark:text-stone-100 transition-colors duration-150">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F7F6F2]/85 dark:bg-[#0B0D11]/85 backdrop-blur-md border-b border-stone-200/80 dark:border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap shrink-0"
          >
            Attend75
          </a>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-[#13161D] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:focus-visible:outline-stone-100 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Add Subject</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7">
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Attendance Overview
            </h1>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400">
              Monitor your 75% eligibility margin across every course. Changes save automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLoadSampleDataClick}
            className="min-h-[40px] self-start sm:self-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-stone-200 dark:border-white/10 bg-white dark:bg-[#13161D] text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Load Sample Data</span>
          </button>
        </div>

        {/* Cloud Sync Notice (shown only when Supabase returns an actionable error) */}
        {cloudError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <p className="leading-relaxed">
                {cloudError} Data continues to save locally in your browser.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCloudError(null)}
              aria-label="Dismiss notice"
              className="p-1 rounded text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Summary Overview */}
        <SummaryCards summary={summary} />

        {/* Filter & Search Toolbar */}
        <section
          aria-label="Filter and search subjects"
          className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1"
        >
          {/* Filter Tabs */}
          <div
            role="tablist"
            aria-label="Attendance status filter"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-[#13161D] border border-stone-200/80 dark:border-white/[0.08] self-start overflow-x-auto max-w-full"
          >
            {filterTabs.map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white dark:bg-white/[0.1] text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      isActive
                        ? 'text-stone-500 dark:text-stone-300'
                        : 'text-stone-500/80 dark:text-stone-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-4 h-4 text-stone-400 dark:text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or code..."
                aria-label="Search subjects by name or code"
                className="w-full min-h-[40px] pl-9 pr-8 py-2 text-sm rounded-lg bg-white dark:bg-[#13161D] border border-stone-200 dark:border-white/10 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 dark:focus:border-emerald-400 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort subjects"
              className="min-h-[40px] px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#13161D] border border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 dark:focus:border-emerald-400 transition-colors cursor-pointer"
            >
              <option value="default">Sort: Default</option>
              <option value="lowest">Sort: Lowest % First</option>
              <option value="highest">Sort: Highest % First</option>
              <option value="name">Sort: Name (A–Z)</option>
            </select>
          </div>
        </section>

        {/* Subject Cards Grid or Empty States */}
        {subjects.length === 0 ? (
          <section className="bg-white dark:bg-[#13161D] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-10 sm:p-14 text-center max-w-xl mx-auto my-8">
            <div className="w-12 h-12 rounded-xl bg-stone-100 dark:bg-white/[0.06] text-stone-700 dark:text-stone-200 flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
              No subjects tracked yet
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              Add your first course to calculate your 75% attendance margin, or load sample subjects to explore the dashboard right away.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleOpenCreate}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Add First Subject</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSampleDataClick}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium border border-stone-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Load Sample Data</span>
              </button>
            </div>
          </section>
        ) : filteredAndSortedSubjects.length === 0 ? (
          <section className="bg-white dark:bg-[#13161D] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-10 text-center">
            <h2 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              No matching subjects
            </h2>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400">
              No subjects match your current search or filter selection.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('all');
                }}
                className="mt-4 min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Filters</span>
              </button>
            )}
          </section>
        ) : (
          <section
            aria-label="Subjects list"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
          >
            {filteredAndSortedSubjects.map((subject) => (
              <SubjectCard
                key={subject.id}
                subject={subject}
                onMarkAttended={handleMarkAttended}
                onMarkMissed={handleMarkMissed}
                onEdit={handleOpenEdit}
                onDelete={(item) => setDeletingSubject(item)}
              />
            ))}
          </section>
        )}
      </main>

      {/* Add / Edit Subject Modal */}
      <SubjectModal
        isOpen={isSubjectModalOpen}
        editingSubject={editingSubject}
        onClose={() => {
          setIsSubjectModalOpen(false);
          setEditingSubject(null);
        }}
        onSave={handleSaveSubject}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deletingSubject !== null}
        title="Delete Subject"
        description={
          deletingSubject
            ? `Are you sure you want to remove "${deletingSubject.name}" (${deletingSubject.code})? You can undo right after or re-add it later.`
            : ''
        }
        confirmLabel="Delete Subject"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingSubject(null)}
      />

      {/* Load Sample Data Confirmation Modal (when subjects already exist) */}
      <ConfirmModal
        isOpen={isSampleConfirmOpen}
        title="Load Sample Data"
        description="Loading sample subjects will replace your current list. You can undo this right afterward if needed."
        confirmLabel="Load Sample Data"
        variant="primary"
        onConfirm={handleConfirmLoadSample}
        onCancel={() => setIsSampleConfirmOpen(false)}
      />

      {/* Feedback / Undo Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-40 flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border ${
            toast.isError
              ? 'bg-rose-950 text-rose-100 border-rose-800'
              : 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-800 dark:border-stone-200'
          }`}
        >
          <span className="text-xs font-medium">{toast.message}</span>
          {toast.previousSubjects && !toast.isError && (
            <button
              type="button"
              onClick={handleUndo}
              className="text-xs font-semibold text-emerald-400 dark:text-emerald-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
