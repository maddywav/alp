import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BookOpen, CalendarCheck, UserPlus } from 'lucide-react';
import { formatDateDisplay } from '../lib/api';
import type { ActiveView, DashboardData } from '../types';

interface DashboardViewProps {
  data: DashboardData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenRegister: () => void;
  onSelectLearner: (id: string) => void;
}

const BANNER_IMAGE_URL = '/src/assets/images/literacy_classroom_banner_1797651448525.jpg';

export function DashboardView({
  data,
  loading,
  error,
  onRetry,
  onNavigate,
  onOpenRegister,
  onSelectLearner,
}: DashboardViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-xl bg-slate-200/70" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-slate-200/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-xl bg-slate-200/70" />
          <div className="h-80 rounded-xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="font-display font-semibold text-slate-900">Unable to load dashboard</p>
        <p className="text-sm text-slate-600 mt-1">{error || 'Please try refreshing the page.'}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { kpis } = data;
  const kpiCards = [
    {
      label: 'Total registered learners',
      value: String(kpis.totalRegistered),
      sub: `${data.availableVillages.length} villages · ${data.availableLanguages.length} languages`,
    },
    {
      label: 'Total classes conducted',
      value: String(kpis.totalClassesConducted),
      sub: `Overall attendance ${kpis.overallAttendanceAvg}%`,
    },
    {
      label: "Today's attendance",
      value: kpis.todayAttendanceRate !== null ? `${kpis.todayAttendanceRate}%` : 'Not marked',
      sub:
        kpis.todayTotalMarked > 0
          ? `${kpis.todayPresent} of ${kpis.todayTotalMarked} present`
          : formatDateDisplay(data.today),
    },
    {
      label: 'Learners currently enrolled',
      value: String(kpis.currentlyEnrolled),
      sub: `${kpis.completedCount} completed · ${kpis.pausedCount} paused`,
    },
    {
      label: 'Overall learning progress',
      value: `${kpis.overallProgressAvg}%`,
      sub: `${kpis.needsSupportCount} need extra support`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Overview Split Banner */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-blue-700">
              Community Education · {formatDateDisplay(data.today)}
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tracking-tight mt-1.5 text-balance">
              Adult Literacy Program
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-xl leading-relaxed">
              Register adult learners across rural centers, record daily class attendance, and track
              reading, writing, mathematics, and digital literacy progress in one clear workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenRegister}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Register Learner</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <CalendarCheck className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
              <span>Mark Attendance</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[190px] lg:min-h-0 bg-slate-100">
          {!imgFailed ? (
            <img
              src={BANNER_IMAGE_URL}
              alt="Adult learners studying notebooks and practicing smartphone skills in a village community center"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-slate-100 text-blue-800">
              <BookOpen className="w-10 h-10 mb-2 opacity-75" aria-hidden="true" />
              <p className="text-xs font-medium text-center">Village Adult Literacy Center</p>
            </div>
          )}
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section
        aria-label="Key programme indicators"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        {kpiCards.map((kpi) => (
          <div key={kpi.label} className="p-5 flex flex-col justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className="font-display font-bold text-2xl sm:text-3xl text-slate-900 tabular-nums tracking-tight">
              {kpi.value}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">{kpi.sub}</p>
          </div>
        ))}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Attendance Trend
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Present vs absent learners across recent classes
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Manage</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {data.attendanceTrend.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Record class attendance to see trends.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.attendanceTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#fff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="present" name="Present" stackId="a" fill="#1d4ed8" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="absent" name="Absent" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Learning Improvements Over Time
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Average learner scores (%) by literacy category
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Update</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {data.progressTrend.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Update learner progress to build improvement history.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.progressTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#fff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="reading" name="Reading" stroke="#1d4ed8" strokeWidth={2.25} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="writing" name="Writing" stroke="#0284c7" strokeWidth={2} dot={{ r: 2.5 }} />
                  <Line type="monotone" dataKey="mathematics" name="Mathematics" stroke="#0f766e" strokeWidth={2} dot={{ r: 2.5 }} />
                  <Line type="monotone" dataKey="digital_literacy" name="Digital Literacy" stroke="#4f46e5" strokeWidth={2} dot={{ r: 2.5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Secondary Row: Category Levels + Support Priority */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h3 className="font-display font-semibold text-base text-slate-900">
            Skill Level Distribution
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Number of learners at Beginner, Intermediate, and Advanced levels
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.categoryDistribution}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="category" width={100} tick={{ fontSize: 12, fill: '#334155' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderColor: '#e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="beginner" name="Beginner" stackId="lvl" fill="#f59e0b" />
                <Bar dataKey="intermediate" name="Intermediate" stackId="lvl" fill="#2563eb" />
                <Bar dataKey="advanced" name="Advanced" stackId="lvl" fill="#16a34a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display font-semibold text-base text-slate-900">
                Learners Needing Additional Support
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Low attendance or foundational skill scores requiring follow-up
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Full Report</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {data.supportPreview.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-sm text-slate-500">
              All active learners are currently meeting attendance and progress targets.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.supportPreview.map((learner) => (
                <div
                  key={learner.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectLearner(learner.id)}
                      className="text-sm font-semibold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer truncate block text-left"
                    >
                      {learner.full_name}
                    </button>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {learner.village_name} · {learner.support_reasons[0]}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-xs font-semibold text-amber-700">
                      {learner.overall_progress}% progress
                    </p>
                    <p className="text-xs text-slate-500">{learner.attendance_rate}% attendance</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Village Summary Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-semibold text-base text-slate-900">
              Village Center Overview
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Enrollment, attendance, and average progress by village
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('learners')}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
          >
            View all learners
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-6">Village</th>
                <th className="py-3 px-4 text-right">Registered</th>
                <th className="py-3 px-4 text-right">Enrolled</th>
                <th className="py-3 px-4 text-right">Attendance</th>
                <th className="py-3 px-6 text-right">Avg. Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.villageSummary.map((row) => (
                <tr key={row.village} className="hover:bg-slate-50/70">
                  <td className="py-3 px-6 font-medium text-slate-900">{row.village}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {row.learners}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {row.enrolled}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums">
                    {row.attendance_rate}%
                  </td>
                  <td className="py-3 px-6 text-right font-mono text-xs font-medium text-blue-700 tabular-nums">
                    {row.avg_progress}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
