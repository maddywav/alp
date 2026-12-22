import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Download, Save, X } from 'lucide-react';
import { api, formatDateDisplay, formatMonthDisplay } from '../lib/api';
import type {
  AttendanceSheetResponse,
  AttendanceStatus,
  MonthlyAttendanceReport,
} from '../types';

interface AttendanceViewProps {
  defaultDate: string;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

export function AttendanceView({ defaultDate, onSaved, onError }: AttendanceViewProps) {
  const [tab, setTab] = useState<'daily' | 'report'>('daily');
  const [selectedDate, setSelectedDate] = useState(defaultDate || new Date().toISOString().slice(0, 10));
  const [topic, setTopic] = useState('Regular Literacy Class');
  const [facilitator, setFacilitator] = useState('Ananya Rao');
  const [sheet, setSheet] = useState<AttendanceSheetResponse | null>(null);
  const [marks, setMarks] = useState<Record<string, AttendanceStatus | null>>({});
  const [loadingSheet, setLoadingSheet] = useState(true);
  const [saving, setSaving] = useState(false);

  const [reportMonth, setReportMonth] = useState((defaultDate || new Date().toISOString().slice(0, 10)).slice(0, 7));
  const [report, setReport] = useState<MonthlyAttendanceReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const loadSheet = useCallback(
    async (dateStr: string) => {
      setLoadingSheet(true);
      try {
        const res = await api.getAttendanceSheet(dateStr);
        setSheet(res);
        setTopic(res.session.topic);
        setFacilitator(res.session.facilitator);
        const initial: Record<string, AttendanceStatus | null> = {};
        for (const row of res.rows) {
          initial[row.learner_id] = row.status;
        }
        setMarks(initial);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Unable to load attendance sheet.');
      } finally {
        setLoadingSheet(false);
      }
    },
    [onError],
  );

  const loadReport = useCallback(
    async (monthStr: string) => {
      setLoadingReport(true);
      try {
        const res = await api.getMonthlyAttendanceReport(monthStr);
        setReport(res);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Unable to load monthly attendance report.');
      } finally {
        setLoadingReport(false);
      }
    },
    [onError],
  );

  useEffect(() => {
    if (tab === 'daily') {
      loadSheet(selectedDate);
    } else {
      loadReport(reportMonth);
    }
  }, [tab, selectedDate, reportMonth, loadSheet, loadReport]);

  const counts = useMemo(() => {
    const rows = sheet?.rows || [];
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    for (const r of rows) {
      const m = marks[r.learner_id];
      if (m === 'Present') present += 1;
      else if (m === 'Absent') absent += 1;
      else unmarked += 1;
    }
    return { present, absent, unmarked, total: rows.length };
  }, [sheet, marks]);

  const setAllMarks = (status: AttendanceStatus) => {
    if (!sheet) return;
    const next: Record<string, AttendanceStatus> = {};
    for (const r of sheet.rows) {
      next[r.learner_id] = status;
    }
    setMarks(next);
  };

  const handleSave = async () => {
    if (!sheet) return;
    const entries: Array<{ learner_id: string; status: AttendanceStatus }> = [];
    for (const row of sheet.rows) {
      const m = marks[row.learner_id];
      if (m === 'Present' || m === 'Absent') {
        entries.push({ learner_id: row.learner_id, status: m });
      }
    }
    if (entries.length === 0) {
      onError('Mark at least one learner Present or Absent before saving.');
      return;
    }

    setSaving(true);
    try {
      await api.saveAttendance({
        date: selectedDate,
        topic: topic.trim() || 'Regular Literacy Class',
        facilitator: facilitator.trim() || 'Community Volunteer',
        entries,
      });
      await loadSheet(selectedDate);
      onSaved(`Attendance saved for ${formatDateDisplay(selectedDate)} (${entries.length} learners).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Segmented Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-xl text-slate-900">Attendance Management</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Mark daily Present or Absent records and review monthly attendance reports
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setTab('daily')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'daily' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mark Daily Attendance
          </button>
          <button
            type="button"
            onClick={() => setTab('report')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'report' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Attendance Report
          </button>
        </div>
      </div>

      {tab === 'daily' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 space-y-5">
            {/* Session Controls */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="attendance-date" className="block text-xs font-medium text-slate-600 mb-1.5">
                    Attendance date
                  </label>
                  <input
                    id="attendance-date"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="attendance-topic" className="block text-xs font-medium text-slate-600 mb-1.5">
                    Class topic
                  </label>
                  <input
                    id="attendance-topic"
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., Reading Practice"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="attendance-facilitator" className="block text-xs font-medium text-slate-600 mb-1.5">
                    Volunteer facilitator
                  </label>
                  <input
                    id="attendance-facilitator"
                    type="text"
                    value={facilitator}
                    onChange={(e) => setFacilitator(e.target.value)}
                    placeholder="e.g., Ananya Rao"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm tabular-nums">
                  <span className="text-emerald-700 font-semibold">Present: {counts.present}</span>
                  <span className="text-red-700 font-semibold">Absent: {counts.absent}</span>
                  <span className="text-slate-500">Unmarked: {counts.unmarked}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAllMarks('Present')}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    Mark All Present
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllMarks('Absent')}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    Mark All Absent
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || loadingSheet}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
                  >
                    <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Roster */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {loadingSheet ? (
                <div className="p-6 space-y-3 animate-pulse">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-11 bg-slate-100 rounded" />
                  ))}
                </div>
              ) : !sheet || sheet.rows.length === 0 ? (
                <div className="py-12 px-6 text-center text-sm text-slate-500">
                  Register learners first before recording daily attendance.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Learner</th>
                        <th className="py-3 px-4 hidden sm:table-cell">Village</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Overall %</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Mark Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sheet.rows.map((row) => {
                        const status = marks[row.learner_id];
                        return (
                          <tr key={row.learner_id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{row.full_name}</p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                <span className="font-mono text-blue-700">{row.learner_id}</span>
                                <span className="sm:hidden"> · {row.village_name}</span>
                                {row.learner_status !== 'Enrolled' && ` · ${row.learner_status}`}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-slate-600 hidden sm:table-cell">
                              {row.village_name}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap tabular-nums">
                              <span
                                className={`font-mono text-xs font-semibold ${
                                  row.total_sessions > 0 && row.attendance_rate < 65
                                    ? 'text-amber-700'
                                    : 'text-slate-800'
                                }`}
                              >
                                {row.total_sessions > 0 ? `${row.attendance_rate}%` : '—'}
                              </span>
                              <p className="text-[11px] text-slate-400">
                                {row.present_sessions}/{row.total_sessions} classes
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMarks((prev) => ({ ...prev, [row.learner_id]: 'Present' }))
                                  }
                                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer min-h-[38px] ${
                                    status === 'Present'
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-400 hover:text-emerald-700'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Present</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMarks((prev) => ({ ...prev, [row.learner_id]: 'Absent' }))
                                  }
                                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer min-h-[38px] ${
                                    status === 'Absent'
                                      ? 'bg-red-600 border-red-600 text-white'
                                      : 'bg-white border-slate-300 text-slate-700 hover:border-red-400 hover:text-red-700'
                                  }`}
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Absent</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Recent Conducted Classes Sidebar */}
          <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display font-semibold text-base text-slate-900">
                Recent Classes
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Select any date to view or update attendance
              </p>
            </div>
            {!sheet || sheet.recentSessions.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No classes conducted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {sheet.recentSessions.map((session) => {
                  const isActive = session.session_date === selectedDate;
                  const rate =
                    session.marked_count > 0
                      ? Math.round((session.present_count / session.marked_count) * 100)
                      : 0;
                  return (
                    <button
                      key={session.session_date}
                      type="button"
                      onClick={() => setSelectedDate(session.session_date)}
                      className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                        isActive ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-mono font-semibold inline-flex items-center gap-1.5 ${
                            isActive ? 'text-blue-700' : 'text-slate-700'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          {formatDateDisplay(session.session_date)}
                        </span>
                        <span className="text-xs font-mono font-medium text-slate-800 tabular-nums">
                          {rate}% ({session.present_count}/{session.marked_count})
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 truncate">{session.topic}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      ) : (
        /* Monthly Attendance Report Tab */
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label htmlFor="report-month-select" className="text-sm font-medium text-slate-700 whitespace-nowrap">
                Report month
              </label>
              <select
                id="report-month-select"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                {(report?.availableMonths || [reportMonth]).map((m) => (
                  <option key={m} value={m}>
                    {formatMonthDisplay(m)}
                  </option>
                ))}
              </select>
            </div>
            <a
              href={api.exportCsvUrl('attendance', reportMonth)}
              download
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Monthly CSV</span>
            </a>
          </div>

          {loadingReport || !report ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 animate-pulse">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 bg-slate-100 rounded" />
              ))}
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Classes in {formatMonthDisplay(report.month)}</p>
                  <p className="font-display font-bold text-2xl text-slate-900 mt-1 tabular-nums">
                    {report.summary.totalSessions}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Monthly attendance rate</p>
                  <p className="font-display font-bold text-2xl text-blue-700 mt-1 tabular-nums">
                    {report.summary.averageRate}%
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Present / Absent marks</p>
                  <p className="font-display font-bold text-2xl text-slate-900 mt-1 tabular-nums">
                    {report.summary.totalPresent} / {report.summary.totalAbsent}
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-xs text-slate-500">Perfect attendance learners</p>
                  <p className="font-display font-bold text-2xl text-emerald-700 mt-1 tabular-nums">
                    {report.summary.perfectAttendanceCount}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4 sticky left-0 bg-slate-50 z-10 min-w-[180px]">Learner</th>
                        {report.sessionDates.map((d) => (
                          <th key={d} className="py-3 px-2.5 text-center font-mono whitespace-nowrap">
                            {d.slice(8, 10)}
                          </th>
                        ))}
                        <th className="py-3 px-3 text-right whitespace-nowrap">Present</th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Monthly %</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Overall %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.learners.map((row) => (
                        <tr key={row.learner_id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 sticky left-0 bg-white z-10">
                            <p className="font-medium text-slate-900">{row.full_name}</p>
                            <p className="text-[11px] text-slate-500">{row.village_name}</p>
                          </td>
                          {report.sessionDates.map((d) => {
                            const mark = row.records[d];
                            return (
                              <td key={d} className="py-2.5 px-2.5 text-center font-mono text-xs font-semibold">
                                {mark === 'Present' ? (
                                  <span className="text-emerald-700" title="Present">P</span>
                                ) : mark === 'Absent' ? (
                                  <span className="text-red-700" title="Absent">A</span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            );
                          })}
                          <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {row.present_count}/{row.marked_count}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                            {row.marked_count > 0 ? `${row.monthly_rate}%` : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                            {row.cumulative_rate}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
