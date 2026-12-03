import { Subject } from '../types/attendance';

export function createSampleSubjects(): Subject[] {
  const now = Date.now();
  return [
    {
      id: 'sample-cs301',
      name: 'Data Structures & Algorithms',
      code: 'CS-301',
      attended: 26,
      total: 30,
      updatedAt: now - 5000,
    },
    {
      id: 'sample-cs304',
      name: 'Operating Systems',
      code: 'CS-304',
      attended: 18,
      total: 26,
      updatedAt: now - 4000,
    },
    {
      id: 'sample-ma202',
      name: 'Linear Algebra & Probability',
      code: 'MA-202',
      attended: 24,
      total: 28,
      updatedAt: now - 3000,
    },
    {
      id: 'sample-cs312',
      name: 'Database Management Systems',
      code: 'CS-312',
      attended: 15,
      total: 20,
      updatedAt: now - 2000,
    },
    {
      id: 'sample-ec210',
      name: 'Digital Logic & Architecture',
      code: 'EC-210',
      attended: 14,
      total: 22,
      updatedAt: now - 1000,
    },
    {
      id: 'sample-hs105',
      name: 'Technical Communication',
      code: 'HS-105',
      attended: 17,
      total: 19,
      updatedAt: now,
    },
  ];
}
