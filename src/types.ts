export type Gender = 'Female' | 'Male' | 'Other';
export type LearnerStatus = 'Enrolled' | 'Completed' | 'Paused';
export type AttendanceStatus = 'Present' | 'Absent';
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type SkillCategory = 'reading' | 'writing' | 'mathematics' | 'digital_literacy';

export interface ProgressSnapshot {
  reading_level: SkillLevel;
  reading_score: number;
  writing_level: SkillLevel;
  writing_score: number;
  mathematics_level: SkillLevel;
  mathematics_score: number;
  digital_literacy_level: SkillLevel;
  digital_literacy_score: number;
  remarks: string;
  updated_at: string;
  overall_score: number;
}

export interface LearnerRecord {
  id: string;
  full_name: string;
  age: number;
  gender: Gender;
  village_name: string;
  contact_number: string;
  preferred_language: string;
  registration_date: string;
  status: LearnerStatus;
  notes: string;
  created_at: string;
  updated_at: string;
  total_sessions: number;
  present_sessions: number;
  attendance_rate: number;
  reading_level: SkillLevel;
  reading_score: number;
  writing_level: SkillLevel;
  writing_score: number;
  mathematics_level: SkillLevel;
  mathematics_score: number;
  digital_literacy_level: SkillLevel;
  digital_literacy_score: number;
  overall_progress: number;
  progress_remarks: string;
  progress_updated_at: string;
  needs_support: boolean;
  support_reasons: string[];
}

export interface AttendanceTrendPoint {
  date: string;
  label: string;
  present: number;
  absent: number;
  total: number;
  rate: number;
}

export interface ProgressTrendPoint {
  month: string;
  label: string;
  reading: number;
  writing: number;
  mathematics: number;
  digital_literacy: number;
  overall: number;
}

export interface CategoryDistribution {
  category: string;
  key: SkillCategory;
  beginner: number;
  intermediate: number;
  advanced: number;
  averageScore: number;
}

export interface VillageSummary {
  village: string;
  learners: number;
  enrolled: number;
  attendance_rate: number;
  avg_progress: number;
}

export interface DashboardData {
  today: string;
  kpis: {
    totalRegistered: number;
    totalClassesConducted: number;
    todayAttendanceRate: number | null;
    todayPresent: number;
    todayTotalMarked: number;
    currentlyEnrolled: number;
    completedCount: number;
    pausedCount: number;
    overallProgressAvg: number;
    overallAttendanceAvg: number;
    needsSupportCount: number;
  };
  attendanceTrend: AttendanceTrendPoint[];
  progressTrend: ProgressTrendPoint[];
  categoryDistribution: CategoryDistribution[];
  villageSummary: VillageSummary[];
  supportPreview: LearnerRecord[];
  recentRegistrations: LearnerRecord[];
  availableVillages: string[];
  availableLanguages: string[];
}

export interface AttendanceSessionInfo {
  session_date: string;
  topic: string;
  facilitator: string;
  present_count: number;
  absent_count: number;
  marked_count: number;
}

export interface AttendanceSheetRow {
  learner_id: string;
  full_name: string;
  village_name: string;
  preferred_language: string;
  learner_status: LearnerStatus;
  status: AttendanceStatus | null;
  present_sessions: number;
  total_sessions: number;
  attendance_rate: number;
}

export interface AttendanceSheetResponse {
  date: string;
  session: {
    session_date: string;
    topic: string;
    facilitator: string;
    exists: boolean;
  };
  rows: AttendanceSheetRow[];
  recentSessions: AttendanceSessionInfo[];
}

export interface MonthlyAttendanceLearnerRow {
  learner_id: string;
  full_name: string;
  village_name: string;
  status: LearnerStatus;
  present_count: number;
  absent_count: number;
  marked_count: number;
  monthly_rate: number;
  cumulative_rate: number;
  records: Record<string, AttendanceStatus>;
}

export interface MonthlyAttendanceReport {
  month: string;
  availableMonths: string[];
  sessionDates: string[];
  summary: {
    totalSessions: number;
    averageRate: number;
    totalPresent: number;
    totalAbsent: number;
    perfectAttendanceCount: number;
  };
  learners: MonthlyAttendanceLearnerRow[];
}

export interface ProgressHistoryPoint {
  month_label: string;
  label: string;
  reading_score: number;
  writing_score: number;
  mathematics_score: number;
  digital_literacy_score: number;
  overall_score: number;
}

export interface LearnerDetailResponse {
  learner: LearnerRecord;
  attendanceHistory: Array<{
    attendance_date: string;
    status: AttendanceStatus;
    topic: string;
  }>;
  progressHistory: ProgressHistoryPoint[];
}

export interface ReportsResponse {
  month: string;
  availableMonths: string[];
  programmePerformance: {
    totalRegistered: number;
    currentlyEnrolled: number;
    completedCount: number;
    totalClassesConducted: number;
    averageAttendanceRate: number;
    averageProgressScore: number;
    advancedLearnersCount: number;
    needsSupportCount: number;
    categoryAverages: Array<{
      category: string;
      average: number;
      beginner: number;
      intermediate: number;
      advanced: number;
    }>;
  };
  monthlyAttendance: MonthlyAttendanceReport;
  individualProgress: LearnerRecord[];
  supportNeeded: LearnerRecord[];
}

export type ActiveView = 'dashboard' | 'learners' | 'attendance' | 'progress' | 'reports';
