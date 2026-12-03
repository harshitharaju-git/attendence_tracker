export const ATTENDANCE_TARGET = 75;

export interface Subject {
  id: string;
  name: string;
  code: string;
  attended: number;
  total: number;
  updatedAt: number;
}

export type SubjectFormData = {
  name: string;
  code: string;
  attended: number;
  total: number;
};

export type FilterTab = 'all' | 'on-track' | 'low';

export type SortOption = 'default' | 'lowest' | 'highest' | 'name';

export type ThemeMode = 'light' | 'dark';

export interface SubjectStats {
  percentage: number;
  isOnTrack: boolean;
  skippableClasses: number;
  requiredClasses: number;
  adviceText: string;
}

export interface OverallSummary {
  overallPercentage: number;
  totalSubjects: number;
  onTrackCount: number;
  lowCount: number;
  totalAttended: number;
  totalConducted: number;
  totalSkippableBuffer: number;
  totalRecoveryNeeded: number;
}

export function calculateSubjectStats(subject: Pick<Subject, 'attended' | 'total'>): SubjectStats {
  const { attended, total } = subject;

  if (total <= 0) {
    return {
      percentage: 0,
      isOnTrack: false,
      skippableClasses: 0,
      requiredClasses: 1,
      adviceText: 'No classes logged yet. Attend your first class to reach 100%.',
    };
  }

  const percentage = (attended / total) * 100;
  const isOnTrack = percentage >= ATTENDANCE_TARGET;

  if (isOnTrack) {
    // Max consecutive misses m such that attended / (total + m) >= 0.75
    // attended >= 0.75 * (total + m) => 4 * attended >= 3 * total + 3 * m
    const skippableClasses = Math.max(0, Math.floor((4 * attended - 3 * total) / 3));

    const adviceText =
      skippableClasses > 0
        ? `You can skip ${skippableClasses} ${skippableClasses === 1 ? 'class' : 'classes'} and stay at ≥ 75%.`
        : 'Right on the 75% line — attend the next class to stay safe.';

    return {
      percentage,
      isOnTrack,
      skippableClasses,
      requiredClasses: 0,
      adviceText,
    };
  }

  // Min consecutive attends n such that (attended + n) / (total + n) >= 0.75
  // 4 * (attended + n) >= 3 * (total + n) => n >= 3 * total - 4 * attended
  const requiredClasses = Math.max(1, 3 * total - 4 * attended);
  const adviceText = `Attend the next ${requiredClasses} ${requiredClasses === 1 ? 'class' : 'classes'} to reach 75%.`;

  return {
    percentage,
    isOnTrack,
    skippableClasses: 0,
    requiredClasses,
    adviceText,
  };
}

export function getOverallSummary(subjects: Subject[]): OverallSummary {
  let totalAttended = 0;
  let totalConducted = 0;
  let onTrackCount = 0;
  let lowCount = 0;
  let totalSkippableBuffer = 0;
  let totalRecoveryNeeded = 0;

  for (const subject of subjects) {
    totalAttended += subject.attended;
    totalConducted += subject.total;
    const stats = calculateSubjectStats(subject);
    if (stats.isOnTrack) {
      onTrackCount += 1;
      totalSkippableBuffer += stats.skippableClasses;
    } else {
      lowCount += 1;
      totalRecoveryNeeded += stats.requiredClasses;
    }
  }

  const overallPercentage =
    totalConducted > 0 ? (totalAttended / totalConducted) * 100 : 0;

  return {
    overallPercentage,
    totalSubjects: subjects.length,
    onTrackCount,
    lowCount,
    totalAttended,
    totalConducted,
    totalSkippableBuffer,
    totalRecoveryNeeded,
  };
}
