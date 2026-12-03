import { Subject, SubjectFormData } from '../types/attendance';

export interface FetchSubjectsResult {
  configured: boolean;
  subjects: Subject[];
  warning?: string;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown };
    if (typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Ignore JSON parse errors
  }
  return fallback;
}

export async function fetchSubjectsFromServer(): Promise<FetchSubjectsResult> {
  const res = await fetch('/api/subjects');
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to load subjects.'));
  }
  const data = (await res.json()) as {
    configured?: boolean;
    subjects?: Subject[];
    warning?: string;
  };
  return {
    configured: Boolean(data.configured),
    subjects: Array.isArray(data.subjects) ? data.subjects : [],
    warning: typeof data.warning === 'string' ? data.warning : undefined,
  };
}

export async function createSubjectOnServer(
  id: string,
  payload: SubjectFormData
): Promise<Subject> {
  const res = await fetch('/api/subjects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...payload }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to save subject.'));
  }
  const data = (await res.json()) as { subject: Subject };
  return data.subject;
}

export async function updateSubjectOnServer(
  id: string,
  payload: SubjectFormData
): Promise<Subject> {
  const res = await fetch(`/api/subjects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to update subject.'));
  }
  const data = (await res.json()) as { subject: Subject };
  return data.subject;
}

export async function deleteSubjectOnServer(id: string): Promise<void> {
  const res = await fetch(`/api/subjects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to delete subject.'));
  }
}

export async function replaceSubjectsOnServer(subjects: Subject[]): Promise<Subject[]> {
  const res = await fetch('/api/subjects/replace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subjects }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to sync subjects.'));
  }
  const data = (await res.json()) as { subjects: Subject[] };
  return data.subjects;
}
