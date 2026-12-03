import { AlertTriangle, BookOpen, CheckCircle2 } from 'lucide-react';
import { ATTENDANCE_TARGET, OverallSummary } from '../types/attendance';

interface SummaryCardsProps {
  summary: OverallSummary;
}

export function SummaryCards({ summary }: SummaryCardsProps) {
  const {
    overallPercentage,
    totalSubjects,
    onTrackCount,
    lowCount,
    totalAttended,
    totalConducted,
    totalSkippableBuffer,
    totalRecoveryNeeded,
  } = summary;

  const hasClasses = totalConducted > 0;
  const isOverallSafe = hasClasses && overallPercentage >= ATTENDANCE_TARGET;

  // Radial gauge geometry
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.min(100, Math.max(0, overallPercentage));
  const strokeDashoffset = circumference - (clampedPct / 100) * circumference;

  return (
    <section
      aria-label="Attendance summary"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
    >
      {/* Focal Anchor Card: Overall Attendance Ring */}
      <div className="lg:col-span-5 bg-white dark:bg-[#13161D] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 flex items-center gap-5">
        <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
          <svg
            className="w-24 h-24 -rotate-90"
            viewBox="0 0 96 96"
            aria-hidden="true"
          >
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              strokeWidth="7"
              className="stroke-stone-100 dark:stroke-white/[0.08]"
            />
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`transition-[stroke-dashoffset] duration-500 ease-out ${
                !hasClasses
                  ? 'stroke-stone-300 dark:stroke-stone-600'
                  : isOverallSafe
                    ? 'stroke-emerald-600 dark:stroke-emerald-400'
                    : 'stroke-rose-600 dark:stroke-rose-400'
              }`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-xl font-bold tracking-tight tabular-nums text-stone-900 dark:text-stone-100">
              {overallPercentage.toFixed(0)}%
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Overall Attendance
            </span>
            {hasClasses && (
              <span
                className={`text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap ${
                  isOverallSafe
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {isOverallSafe ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Target Met</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Below {ATTENDANCE_TARGET}%</span>
                  </>
                )}
              </span>
            )}
          </div>

          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`font-display text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${
                !hasClasses
                  ? 'text-stone-900 dark:text-stone-100'
                  : isOverallSafe
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {overallPercentage.toFixed(1)}%
            </span>
            <span className="font-mono text-xs text-stone-500 dark:text-stone-400 tabular-nums truncate">
              {totalAttended} / {totalConducted} attended
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <div className="flex-1 h-1.5 rounded-full bg-stone-100 dark:bg-white/[0.08] overflow-hidden flex">
              {totalSubjects > 0 && (
                <>
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-400 transition-[width] duration-300"
                    style={{ width: `${(onTrackCount / totalSubjects) * 100}%` }}
                  />
                  <div
                    className="h-full bg-rose-500 dark:bg-rose-400 transition-[width] duration-300"
                    style={{ width: `${(lowCount / totalSubjects) * 100}%` }}
                  />
                </>
              )}
            </div>
            <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
              {ATTENDANCE_TARGET}% goal
            </span>
          </div>
        </div>
      </div>

      {/* Right Trio: Subject & Margin Metrics */}
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#13161D] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Total Subjects
            </span>
            <BookOpen className="w-4 h-4 text-stone-400 dark:text-stone-500 shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <span className="font-display text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-100 tabular-nums">
              {totalSubjects}
            </span>
          </div>
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            {totalConducted} {totalConducted === 1 ? 'session' : 'sessions'} logged
          </p>
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              On Track
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <span className="font-display text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
              {onTrackCount}
            </span>
          </div>
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            {onTrackCount > 0
              ? `${totalSkippableBuffer} skip ${totalSkippableBuffer === 1 ? 'class' : 'classes'} buffer`
              : `At or above ${ATTENDANCE_TARGET}%`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-stone-200/90 dark:border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Low Attendance
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <span className="font-display text-3xl font-bold tracking-tight text-rose-600 dark:text-rose-400 tabular-nums">
              {lowCount}
            </span>
          </div>
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            {lowCount > 0
              ? `${totalRecoveryNeeded} ${totalRecoveryNeeded === 1 ? 'class' : 'classes'} to recover`
              : 'All subjects safe'}
          </p>
        </div>
      </div>
    </section>
  );
}
