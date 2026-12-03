import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { calculateSubjectStats, Subject, SubjectFormData } from '../types/attendance';

interface SubjectModalProps {
  isOpen: boolean;
  editingSubject: Subject | null;
  onClose: () => void;
  onSave: (data: SubjectFormData) => void;
}

export function SubjectModal({
  isOpen,
  editingSubject,
  onClose,
  onSave,
}: SubjectModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [totalStr, setTotalStr] = useState('0');
  const [attendedStr, setAttendedStr] = useState('0');
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingSubject) {
      setName(editingSubject.name);
      setCode(editingSubject.code);
      setTotalStr(String(editingSubject.total));
      setAttendedStr(String(editingSubject.attended));
    } else {
      setName('');
      setCode('');
      setTotalStr('0');
      setAttendedStr('0');
    }
    setError(null);

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 20);
    return () => clearTimeout(timer);
  }, [isOpen, editingSubject]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parsedTotal = Number(totalStr);
  const parsedAttended = Number(attendedStr);
  const isValidNumbers =
    Number.isInteger(parsedTotal) &&
    Number.isInteger(parsedAttended) &&
    parsedTotal >= 0 &&
    parsedAttended >= 0 &&
    parsedAttended <= parsedTotal;

  const previewStats = isValidNumbers
    ? calculateSubjectStats({ attended: parsedAttended, total: parsedTotal })
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();

    if (!trimmedName) {
      setError('Please enter a subject name.');
      return;
    }
    if (!trimmedCode) {
      setError('Please enter a subject code.');
      return;
    }
    if (!Number.isInteger(parsedTotal) || parsedTotal < 0) {
      setError('Total classes conducted must be a whole number of 0 or more.');
      return;
    }
    if (!Number.isInteger(parsedAttended) || parsedAttended < 0) {
      setError('Classes attended must be a whole number of 0 or more.');
      return;
    }
    if (parsedAttended > parsedTotal) {
      setError('Classes attended cannot exceed total classes conducted.');
      return;
    }

    onSave({
      name: trimmedName,
      code: trimmedCode,
      total: parsedTotal,
      attended: parsedAttended,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#13161D] border border-stone-200 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-white/[0.08]">
          <h2 id="subject-modal-title" className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
            {editingSubject ? 'Edit Subject' : 'Add New Subject'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 dark:text-stone-400 dark:hover:text-stone-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="subject-name" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              Subject Name
            </label>
            <input
              ref={nameInputRef}
              id="subject-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Data Structures & Algorithms"
              maxLength={80}
              className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-lg bg-[#FAF9F6] dark:bg-[#0B0D11] border border-stone-300 dark:border-white/15 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 dark:focus:border-emerald-400 transition-colors"
            />
          </div>

          <div>
            <label htmlFor="subject-code" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              Subject Code
            </label>
            <input
              id="subject-code"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., CS-301"
              maxLength={24}
              className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono uppercase rounded-lg bg-[#FAF9F6] dark:bg-[#0B0D11] border border-stone-300 dark:border-white/15 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 dark:focus:border-emerald-400 transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="classes-attended" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                Classes Attended
              </label>
              <input
                id="classes-attended"
                type="number"
                min={0}
                step={1}
                value={attendedStr}
                onChange={(e) => {
                  setAttendedStr(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#FAF9F6] dark:bg-[#0B0D11] border border-stone-300 dark:border-white/15 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 dark:focus:border-emerald-400 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="total-classes" className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                Total Conducted
              </label>
              <input
                id="total-classes"
                type="number"
                min={0}
                step={1}
                value={totalStr}
                onChange={(e) => {
                  setTotalStr(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg bg-[#FAF9F6] dark:bg-[#0B0D11] border border-stone-300 dark:border-white/15 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 dark:focus:border-emerald-400 transition-colors"
              />
            </div>
          </div>

          {previewStats && (
            <div className="pt-3 border-t border-stone-100 dark:border-white/[0.06] flex items-center justify-between gap-3 text-xs">
              <span className="text-stone-500 dark:text-stone-400">Live Preview</span>
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span
                  className={`font-semibold ${
                    previewStats.isOnTrack
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {previewStats.percentage.toFixed(1)}%
                </span>
                <span className="text-stone-400" aria-hidden="true">·</span>
                <span
                  className={
                    previewStats.isOnTrack
                      ? 'text-emerald-700 dark:text-emerald-300 font-sans font-medium'
                      : 'text-rose-700 dark:text-rose-300 font-sans font-medium'
                  }
                >
                  {previewStats.isOnTrack ? 'On Track' : 'Low Attendance'}
                </span>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-5 py-2 rounded-lg text-sm font-medium bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:focus-visible:outline-stone-100 cursor-pointer"
            >
              {editingSubject ? 'Save Changes' : 'Add Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
