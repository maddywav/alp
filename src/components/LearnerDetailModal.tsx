import { useEffect, useState } from 'react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Pencil, TrendingUp, X } from 'lucide-react';
import {
  api,
  formatDateDisplay,
  getLevelBarColor,
  getLevelTextColor,
} from '../lib/api';
import type { LearnerDetailResponse, LearnerRecord } from '../types';

interface LearnerDetailModalProps {
  learnerId: string | null;
  onClose: () => void;
  onEditLearner: (learner: LearnerRecord) => void;
  onOpenProgress: (learner: LearnerRecord) => void;
}

export function LearnerDetailModal({
  learnerId,
  onClose,
  onEditLearner,
  onOpenProgress,
}: LearnerDetailModalProps) {
  const [detail, setDetail] = useState<LearnerDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!learnerId) {
      setDetail(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getLearnerDetail(learnerId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load learner profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [learnerId]);

  if (!learnerId) return null;

  const learner = detail?.learner;
  const skillItems = learner
    ? [
        { label: 'Reading', detail: 'Alphabet & word recognition', level: learner.reading_level, score: learner.reading_score },
        { label: 'Writing', detail: 'Letter & sentence formation', level: learner.writing_level, score: learner.writing_score },
        { label: 'Mathematics', detail: 'Basic calculations', level: learner.mathematics_level, score: learner.mathematics_score },
        { label: 'Digital Literacy', detail: 'Basic smartphone usage', level: learner.digital_literacy_level, score: learner.digital_literacy_score },
      ]
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="learner-detail-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-3xl shadow-lg my-auto max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 id="learner-detail-title" className="font-display font-semibold text-lg text-slate-900 truncate">
              {learner ? learner.full_name : 'Learner Profile'}
            </h2>
            {learner && (
              <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-mono text-blue-700 font-medium">{learner.id}</span>
                <span aria-hidden="true">·</span>
                <span>{learner.village_name}</span>
                <span aria-hidden="true">·</span>
                <span>{learner.preferred_language}</span>
                <span aria-hidden="true">·</span>
                <span>{learner.status}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close learner profile"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {loading && (
            <div className="space-y-4 animate-pulse">
              <div className="h-20 bg-slate-100 rounded-lg" />
              <div className="h-44 bg-slate-100 rounded-lg" />
            </div>
          )}

          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          {learner && !loading && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Age & Gender</p>
                  <p className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                    {learner.age} yrs · {learner.gender}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Contact</p>
                  <p className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                    {learner.contact_number || 'Not provided'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Attendance</p>
                  <p className="text-sm font-semibold text-slate-900 mt-1 tabular-nums">
                    {learner.attendance_rate}% ({learner.present_sessions}/{learner.total_sessions})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Overall Progress</p>
                  <p className="text-sm font-semibold text-blue-700 mt-1 tabular-nums">
                    {learner.overall_progress}%
                  </p>
                </div>
              </div>

              {learner.needs_support && (
                <div className="px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
                  <p className="font-semibold">Additional support recommended</p>
                  <p className="text-amber-800 mt-0.5">{learner.support_reasons.join(' · ')}</p>
                </div>
              )}

              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900 mb-3">
                  Skill Category Levels
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {skillItems.map((item) => (
                    <div key={item.label} className="pb-3 border-b border-slate-100">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{item.label}</p>
                          <p className="text-xs text-slate-500">{item.detail}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className={`text-xs font-semibold ${getLevelTextColor(item.level)}`}>
                            {item.level}
                          </span>
                          <span className="text-xs text-slate-400 mx-1">·</span>
                          <span className="text-xs font-mono font-medium text-slate-800 tabular-nums">
                            {item.score}%
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full mt-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${getLevelBarColor(item.level)}`}
                          style={{ width: `${item.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {learner.progress_remarks && (
                  <p className="text-sm text-slate-600 mt-3">
                    <span className="font-medium text-slate-800">Volunteer remarks:</span>{' '}
                    {learner.progress_remarks}
                  </p>
                )}
              </div>

              {detail.progressHistory.length > 0 && (
                <div>
                  <h3 className="font-display font-semibold text-sm text-slate-900 mb-3">
                    Monthly Improvement Trajectory
                  </h3>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={detail.progressHistory} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#fff',
                            borderColor: '#e2e8f0',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Line type="monotone" dataKey="overall_score" name="Overall %" stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 3 }} />
                        <Line type="monotone" dataKey="reading_score" name="Reading" stroke="#0284c7" strokeWidth={1.5} dot={false} />
                        <Line type="monotone" dataKey="mathematics_score" name="Mathematics" stroke="#0f766e" strokeWidth={1.5} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900 mb-2">
                  Recent Attendance History
                </h3>
                {detail.attendanceHistory.length === 0 ? (
                  <p className="text-sm text-slate-500">No attendance classes recorded for this learner yet.</p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Session Topic</th>
                          <th className="py-2.5 px-3 text-right">Attendance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detail.attendanceHistory.slice(0, 8).map((row) => (
                          <tr key={row.attendance_date} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                              {formatDateDisplay(row.attendance_date)}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{row.topic}</td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold ${
                                  row.status === 'Present' ? 'text-emerald-700' : 'text-red-700'
                                }`}
                              >
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {learner && (
          <div className="px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3 shrink-0 bg-slate-50/60">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditLearner(learner);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              <span>Edit Details</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProgress(learner);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
              <span>Update Progress</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
