import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { api, formatMonthDisplay, getLevelTextColor } from '../lib/api';
import type { LearnerRecord, ReportsResponse } from '../types';

interface ReportsViewProps {
  defaultMonth: string;
  onSelectLearner: (id: string) => void;
  onOpenProgress: (learner: LearnerRecord) => void;
  onError: (msg: string) => void;
}

type ReportTab = 'all' | 'performance' | 'progress' | 'attendance' | 'support';

export function ReportsView({
  defaultMonth,
  onSelectLearner,
  onOpenProgress,
  onError,
}: ReportsViewProps) {
  const [month, setMonth] = useState(defaultMonth || new Date().toISOString().slice(0, 7));
  const [activeTab, setActiveTab] = useState<ReportTab>('all');
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(
    async (selectedMonth: string) => {
      setLoading(true);
      try {
        const res = await api.getReports(selectedMonth);
        setData(res);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Unable to generate reports.');
      } finally {
        setLoading(false);
      }
    },
    [onError],
  );

  useEffect(() => {
    loadReports(month);
  }, [month, loadReports]);

  const show = (section: Exclude<ReportTab, 'all'>) => activeTab === 'all' || activeTab === section;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-xl text-slate-900">Programme Reports</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Individual progress, monthly attendance, overall performance, and support priorities
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Select report month"
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          >
            {(data?.availableMonths || [month]).map((m) => (
              <option key={m} value={m}>
                {formatMonthDisplay(m)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Print Report</span>
          </button>

          <a
            href={api.exportCsvUrl(
              activeTab === 'attendance'
                ? 'attendance'
                : activeTab === 'support'
                  ? 'support'
                  : activeTab === 'progress'
                    ? 'progress'
                    : 'learners',
              month,
            )}
            download
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Export CSV</span>
          </a>
        </div>
      </div>

      {/* Print-only Heading */}
      <div className="hidden print:block border-b border-slate-300 pb-4 mb-4">
        <h1 className="font-display font-bold text-2xl text-slate-900">
          Adult Literacy Program – Registration and Progress Tracker
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Programme Summary Report · {formatMonthDisplay(month)}
        </p>
      </div>

      {/* Section Filter Tabs */}
      <div className="no-print overflow-x-auto">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'all', label: 'Full Report' },
              { id: 'performance', label: 'Overall Performance' },
              { id: 'progress', label: 'Individual Progress' },
              { id: 'attendance', label: 'Monthly Attendance' },
              { id: 'support', label: 'Support Needed' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading || !data ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-32 bg-slate-200/70 rounded-xl" />
          <div className="h-64 bg-slate-200/70 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Overall Programme Performance */}
          {show('performance') && (
            <section className="print-break-inside-avoid bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display font-semibold text-base text-slate-900">
                    1. Overall Programme Performance
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Aggregate indicators across all registered learners and conducted classes
                  </p>
                </div>
                <a
                  href={api.exportCsvUrl('learners')}
                  download
                  className="no-print text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Learners CSV
                </a>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                <div>
                  <p className="text-xs text-slate-500">Registered / Enrolled</p>
                  <p className="font-display font-bold text-2xl text-slate-900 mt-1 tabular-nums">
                    {data.programmePerformance.totalRegistered} / {data.programmePerformance.currentlyEnrolled}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {data.programmePerformance.completedCount} completed programme
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Average Attendance</p>
                  <p className="font-display font-bold text-2xl text-blue-700 mt-1 tabular-nums">
                    {data.programmePerformance.averageAttendanceRate}%
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Across {data.programmePerformance.totalClassesConducted} classes
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Average Learning Score</p>
                  <p className="font-display font-bold text-2xl text-slate-900 mt-1 tabular-nums">
                    {data.programmePerformance.averageProgressScore}%
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {data.programmePerformance.advancedLearnersCount} learners at Advanced level
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Support Priority</p>
                  <p className="font-display font-bold text-2xl text-amber-700 mt-1 tabular-nums">
                    {data.programmePerformance.needsSupportCount}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Learners flagged for follow-up</p>
                </div>
              </div>

              <div className="pt-2">
                <p className="text-xs font-medium text-slate-600 mb-3">
                  Average Score by Literacy Category (%)
                </p>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.programmePerformance.categoryAverages}
                      margin={{ top: 8, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#fff',
                          borderColor: '#e2e8f0',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="average" name="Average %" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={56} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>
          )}

          {/* 2. Learners Who Need Additional Support */}
          {show('support') && (
            <section className="print-break-inside-avoid bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-display font-semibold text-base text-slate-900">
                    2. Learners Needing Additional Support
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Active learners with attendance below 65%, overall score below 48%, or Beginner in 3+ categories
                  </p>
                </div>
                <a
                  href={api.exportCsvUrl('support')}
                  download
                  className="no-print text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Support CSV
                </a>
              </div>

              {data.supportNeeded.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  No learners currently require additional intervention.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-5">Learner</th>
                        <th className="py-3 px-4 whitespace-nowrap">Village & Contact</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Attendance</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Progress</th>
                        <th className="py-3 px-4">Support Reasons</th>
                        <th className="no-print py-3 px-5 text-right whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.supportNeeded.map((learner) => (
                        <tr key={learner.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5">
                            <button
                              type="button"
                              onClick={() => onSelectLearner(learner.id)}
                              className="font-medium text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                            >
                              {learner.full_name}
                            </button>
                            <p className="font-mono text-xs text-blue-700 mt-0.5">{learner.id}</p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="text-slate-800">{learner.village_name}</p>
                            <p className="text-xs font-mono text-slate-500 tabular-nums">
                              {learner.contact_number || 'No phone'}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-amber-700 tabular-nums">
                            {learner.attendance_rate}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-amber-700 tabular-nums">
                            {learner.overall_progress}%
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 min-w-[200px]">
                            {learner.support_reasons.join(' · ')}
                          </td>
                          <td className="no-print py-3 px-5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenProgress(learner)}
                              className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                            >
                              Update progress
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* 3. Monthly Attendance Summary */}
          {show('attendance') && (
            <section className="print-break-inside-avoid bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-display font-semibold text-base text-slate-900">
                    3. Monthly Attendance — {formatMonthDisplay(data.monthlyAttendance.month)}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {data.monthlyAttendance.summary.totalSessions} classes conducted · Average attendance{' '}
                    {data.monthlyAttendance.summary.averageRate}%
                  </p>
                </div>
                <a
                  href={api.exportCsvUrl('attendance', month)}
                  download
                  className="no-print text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Attendance CSV
                </a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-5">Learner ID</th>
                      <th className="py-3 px-4">Full Name</th>
                      <th className="py-3 px-4">Village</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Present</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Absent</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Monthly %</th>
                      <th className="py-3 px-5 text-right whitespace-nowrap">Cumulative %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.monthlyAttendance.learners.map((row) => (
                      <tr key={row.learner_id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-5 font-mono text-xs text-blue-700 whitespace-nowrap">
                          {row.learner_id}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{row.full_name}</td>
                        <td className="py-2.5 px-4 text-slate-600">{row.village_name}</td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs text-emerald-700 tabular-nums">
                          {row.present_count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs text-red-700 tabular-nums">
                          {row.absent_count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold text-blue-700 tabular-nums">
                          {row.marked_count > 0 ? `${row.monthly_rate}%` : '—'}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {row.cumulative_rate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 4. Individual Learner Progress */}
          {show('progress') && (
            <section className="print-break-inside-avoid bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-display font-semibold text-base text-slate-900">
                    4. Individual Learner Progress Report
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Current proficiency levels across all four literacy categories
                  </p>
                </div>
                <a
                  href={api.exportCsvUrl('progress')}
                  download
                  className="no-print text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Progress CSV
                </a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-5">Learner</th>
                      <th className="py-3 px-3 whitespace-nowrap">Reading</th>
                      <th className="py-3 px-3 whitespace-nowrap">Writing</th>
                      <th className="py-3 px-3 whitespace-nowrap">Mathematics</th>
                      <th className="py-3 px-3 whitespace-nowrap">Digital Literacy</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">Overall %</th>
                      <th className="py-3 px-5 text-right whitespace-nowrap">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.individualProgress.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-5">
                          <button
                            type="button"
                            onClick={() => onSelectLearner(l.id)}
                            className="font-medium text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                          >
                            {l.full_name}
                          </button>
                          <p className="text-xs text-slate-500">
                            <span className="font-mono text-blue-700">{l.id}</span> · {l.village_name}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-xs tabular-nums">
                          <span className={`font-semibold ${getLevelTextColor(l.reading_level)}`}>
                            {l.reading_level}
                          </span>{' '}
                          <span className="text-slate-500">({l.reading_score}%)</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-xs tabular-nums">
                          <span className={`font-semibold ${getLevelTextColor(l.writing_level)}`}>
                            {l.writing_level}
                          </span>{' '}
                          <span className="text-slate-500">({l.writing_score}%)</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-xs tabular-nums">
                          <span className={`font-semibold ${getLevelTextColor(l.mathematics_level)}`}>
                            {l.mathematics_level}
                          </span>{' '}
                          <span className="text-slate-500">({l.mathematics_score}%)</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-xs tabular-nums">
                          <span className={`font-semibold ${getLevelTextColor(l.digital_literacy_level)}`}>
                            {l.digital_literacy_level}
                          </span>{' '}
                          <span className="text-slate-500">({l.digital_literacy_score}%)</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs font-bold text-blue-700 tabular-nums">
                          {l.overall_progress}%
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {l.attendance_rate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
