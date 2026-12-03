import { AlertTriangle, Check, CheckCircle2, Info, Pencil, Trash2, X } from 'lucide-react';
import { ATTENDANCE_TARGET, calculateSubjectStats, Subject } from '../types/attendance';

interface SubjectCardProps {
  subject: Subject;
  onMarkAttended: (id: string) => void;
  onMarkMissed: (id: string) => void;
  onEdit: (subject: Subject) => void;
  onDelete: (subject: Subject) => void;
}

export function SubjectCard({
  subject,
  onMarkAttended,
  onMarkMissed,
  onEdit,
  onDelete,
}: SubjectCardProps) {
  const stats = calculateSubjectStats(subject);
  const clampedWidth = Math.min(100, Math.max(0, stats.percentage));

  return (
    <article className="bg-white dark:bg-[#13161D] border border-stone-200/90 dark:border-white/[0.08] hover:border-stone-300 dark:hover:border-white/[0.18] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 transition-[border-color,transform] duration-150 hover:-translate-y-0.5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-xs text-stone-500 dark:text-stone-400">
            <span className="truncate">{subject.code}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums whitespace-nowrap">
              {subject.attended}/{subject.total}
            </span>
          </div>
          <h3
            className="mt-1.5 font-display text-base font-semibold text-stone-900 dark:text-stone-100 leading-snug truncate"
            title={subject.name}
          >
            {subject.name}
          </h3>
        </div>

        <span
          className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border whitespace-nowrap ${
            stats.isOnTrack
              ? 'bg-emerald-50/80 text-emerald-700 border-emerald-200/90 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
              : 'bg-rose-50/80 text-rose-700 border-rose-200/90 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60'
          }`}
        >
          {stats.isOnTrack ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>On Track</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Low Attendance</span>
            </>
          )}
        </span>
      </div>

      {/* Metrics & Progress Bar */}
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-2.5">
          <span
            className={`font-display text-3xl font-bold tracking-tight tabular-nums ${
              stats.isOnTrack
                ? 'text-stone-900 dark:text-stone-100'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {stats.percentage.toFixed(1)}%
          </span>
          <span className="font-mono text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            {subject.attended} / {subject.total} classes
          </span>
        </div>

        <div
          className="relative h-2.5 w-full rounded-full bg-stone-100 dark:bg-white/[0.08] overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(stats.percentage)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${subject.name} attendance ${stats.percentage.toFixed(1)}%`}
        >
          <div
            className={`h-full rounded-full transition-[width] duration-300 ease-out ${
              stats.isOnTrack
                ? 'bg-emerald-600 dark:bg-emerald-400'
                : 'bg-rose-600 dark:bg-rose-400'
            }`}
            style={{ width: `${clampedWidth}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-stone-900/30 dark:bg-white/40"
            style={{ left: `${ATTENDANCE_TARGET}%` }}
            title={`${ATTENDANCE_TARGET}% target threshold`}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Smart 75% Calculation Insight */}
      <div className="pt-3 border-t border-stone-100 dark:border-white/[0.06] flex items-start gap-2">
        <Info
          className={`w-4 h-4 mt-0.5 shrink-0 ${
            stats.isOnTrack
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
          aria-hidden="true"
        />
        <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
          {stats.adviceText}
        </p>
      </div>

      {/* Quick Actions & Edit / Delete */}
      <div className="pt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onMarkAttended(subject.id)}
          className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100 active:scale-[0.98] border border-emerald-200/90 dark:bg-emerald-950/35 dark:text-emerald-300 dark:border-emerald-800/60 dark:hover:bg-emerald-900/45 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>+ Attended</span>
        </button>

        <button
          type="button"
          onClick={() => onMarkMissed(subject.id)}
          className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap bg-rose-50/80 text-rose-700 hover:bg-rose-100 active:scale-[0.98] border border-rose-200/90 dark:bg-rose-950/35 dark:text-rose-300 dark:border-rose-800/60 dark:hover:bg-rose-900/45 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 cursor-pointer"
        >
          <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>+ Missed</span>
        </button>

        <div className="flex items-center gap-1 pl-1.5 border-l border-stone-200 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => onEdit(subject)}
            aria-label={`Edit ${subject.name}`}
            title="Edit subject"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 dark:text-stone-400 dark:hover:text-stone-100 dark:hover:bg-white/[0.06] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-500 cursor-pointer"
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(subject)}
            aria-label={`Delete ${subject.name}`}
            title="Delete subject"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50 dark:text-stone-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
