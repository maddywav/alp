import type {
  AttendanceSheetResponse,
  AttendanceStatus,
  DashboardData,
  Gender,
  LearnerDetailResponse,
  LearnerRecord,
  LearnerStatus,
  MonthlyAttendanceReport,
  ReportsResponse,
  SkillLevel,
} from '../types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!res.ok) {
    let message = 'Something went wrong while communicating with the server.';
    try {
      const payload = (await res.json()) as { error?: string };
      if (payload?.error) message = payload.error;
    } catch {
      // Keep default error message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export interface LearnerFormInput {
  full_name: string;
  age: number;
  gender: Gender;
  village_name: string;
  contact_number: string;
  preferred_language: string;
  registration_date: string;
  status: LearnerStatus;
  notes: string;
}

export interface ProgressUpdateInput {
  reading_level: SkillLevel;
  reading_score: number;
  writing_level: SkillLevel;
  writing_score: number;
  mathematics_level: SkillLevel;
  mathematics_score: number;
  digital_literacy_level: SkillLevel;
  digital_literacy_score: number;
  remarks: string;
}

export const api = {
  getDashboard(): Promise<DashboardData> {
    return requestJson<DashboardData>('/api/dashboard');
  },
  getNextLearnerId(): Promise<{ nextId: string; today: string }> {
    return requestJson<{ nextId: string; today: string }>('/api/learners/next-id');
  },
  getLearners(params?: {
    search?: string;
    village?: string;
    language?: string;
    status?: string;
  }): Promise<{ learners: LearnerRecord[] }> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.village && params.village !== 'All') query.set('village', params.village);
    if (params?.language && params.language !== 'All') query.set('language', params.language);
    if (params?.status && params.status !== 'All') query.set('status', params.status);
    const qs = query.toString();
    return requestJson<{ learners: LearnerRecord[] }>(`/api/learners${qs ? `?${qs}` : ''}`);
  },
  getLearnerDetail(id: string): Promise<LearnerDetailResponse> {
    return requestJson<LearnerDetailResponse>(`/api/learners/${encodeURIComponent(id)}`);
  },
  createLearner(data: LearnerFormInput): Promise<{ learner: LearnerRecord }> {
    return requestJson<{ learner: LearnerRecord }>('/api/learners', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateLearner(id: string, data: LearnerFormInput): Promise<{ learner: LearnerRecord }> {
    return requestJson<{ learner: LearnerRecord }>(`/api/learners/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteLearner(id: string): Promise<{ deleted: boolean; id: string }> {
    return requestJson<{ deleted: boolean; id: string }>(`/api/learners/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
  getAttendanceSheet(date: string): Promise<AttendanceSheetResponse> {
    return requestJson<AttendanceSheetResponse>(`/api/attendance?date=${encodeURIComponent(date)}`);
  },
  saveAttendance(payload: {
    date: string;
    topic: string;
    facilitator: string;
    entries: Array<{ learner_id: string; status: AttendanceStatus }>;
  }): Promise<{ saved: boolean; date: string; savedCount: number }> {
    return requestJson<{ saved: boolean; date: string; savedCount: number }>('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getMonthlyAttendanceReport(month: string): Promise<MonthlyAttendanceReport> {
    return requestJson<MonthlyAttendanceReport>(`/api/attendance/report?month=${encodeURIComponent(month)}`);
  },
  getProgressList(): Promise<{ learners: LearnerRecord[] }> {
    return requestJson<{ learners: LearnerRecord[] }>('/api/progress');
  },
  updateProgress(learnerId: string, data: ProgressUpdateInput): Promise<{ learner: LearnerRecord }> {
    return requestJson<{ learner: LearnerRecord }>(`/api/progress/${encodeURIComponent(learnerId)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  getReports(month: string): Promise<ReportsResponse> {
    return requestJson<ReportsResponse>(`/api/reports?month=${encodeURIComponent(month)}`);
  },
  exportCsvUrl(type: 'learners' | 'attendance' | 'progress' | 'support', month?: string): string {
    const query = new URLSearchParams({ type });
    if (month) query.set('month', month);
    return `/api/reports/export/csv?${query.toString()}`;
  },
};

export function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthDisplay(isoMonth: string): string {
  if (!isoMonth) return '—';
  const parts = isoMonth.split('-').map(Number);
  if (parts.length !== 2 || parts.some(Number.isNaN)) return isoMonth;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function getLevelTextColor(level: SkillLevel): string {
  if (level === 'Advanced') return 'text-emerald-700';
  if (level === 'Intermediate') return 'text-blue-700';
  return 'text-amber-700';
}

export function getLevelBarColor(level: SkillLevel): string {
  if (level === 'Advanced') return 'bg-emerald-600';
  if (level === 'Intermediate') return 'bg-blue-600';
  return 'bg-amber-500';
}

export function getDefaultScoreForLevel(level: SkillLevel): number {
  if (level === 'Advanced') return 85;
  if (level === 'Intermediate') return 60;
  return 30;
}

export function getLevelFromScore(score: number): SkillLevel {
  if (score >= 75) return 'Advanced';
  if (score >= 45) return 'Intermediate';
  return 'Beginner';
}

export const COMMON_LANGUAGES = [
  'Kannada',
  'Hindi',
  'Tulu',
  'Konkani',
  'Malayalam',
  'Marathi',
  'Tamil',
  'Telugu',
  'Urdu',
  'English',
];
