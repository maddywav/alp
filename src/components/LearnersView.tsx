import { useMemo, useState } from 'react';
import { Download, Eye, Pencil, Search, Trash2, UserPlus } from 'lucide-react';
import { api, formatDateDisplay } from '../lib/api';
import type { LearnerRecord } from '../types';

interface LearnersViewProps {
  learners: LearnerRecord[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onRegister: () => void;
  onEdit: (learner: LearnerRecord) => void;
  onViewDetail: (id: string) => void;
  onDeleted: (id: string, name: string) => void;
  onError: (msg: string) => void;
}

export function LearnersView({
  learners,
  loading,
  error,
  onRetry,
  onRegister,
  onEdit,
  onViewDetail,
  onDeleted,
  onError,
}: LearnersViewProps) {
  const [search, setSearch] = useState('');
  const [villageFilter, setVillageFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deleteTarget, setDeleteTarget] = useState<LearnerRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const villages = useMemo(
    () => Array.from(new Set(learners.map((l) => l.village_name))).sort(),
    [learners],
  );
  const languages = useMemo(
    () => Array.from(new Set(learners.map((l) => l.preferred_language))).sort(),
    [learners],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return learners.filter((l) => {
      if (villageFilter !== 'All' && l.village_name !== villageFilter) return false;
      if (languageFilter !== 'All' && l.preferred_language !== languageFilter) return false;
      if (statusFilter !== 'All' && l.status !== statusFilter) return false;
      if (q) {
        return (
          l.id.toLowerCase().includes(q) ||
          l.full_name.toLowerCase().includes(q) ||
          l.village_name.toLowerCase().includes(q) ||
          l.preferred_language.toLowerCase().includes(q) ||
          l.contact_number.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [learners, search, villageFilter, languageFilter, statusFilter]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteLearner(deleteTarget.id);
      const removed = deleteTarget;
      setDeleteTarget(null);
      onDeleted(removed.id, removed.full_name);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete learner.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-xl text-slate-900">Registered Learners</h2>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            Showing {filtered.length} of {learners.length} learners stored in the database
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={api.exportCsvUrl('learners')}
            download
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Export CSV</span>
          </a>
          <button
            type="button"
            onClick={onRegister}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add Learner</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, village..."
            aria-label="Search learners"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>

        <select
          value={villageFilter}
          onChange={(e) => setVillageFilter(e.target.value)}
          aria-label="Filter by village"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
        >
          <option value="All">All villages</option>
          {villages.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>

        <select
          value={languageFilter}
          onChange={(e) => setLanguageFilter(e.target.value)}
          aria-label="Filter by language"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
        >
          <option value="All">All languages</option>
          {languages.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by enrollment status"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
        >
          <option value="All">All statuses</option>
          <option value="Enrolled">Enrolled</option>
          <option value="Completed">Completed</option>
          <option value="Paused">Paused</option>
        </select>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-white border border-red-200 rounded-xl p-6 text-center">
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading && learners.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-10 bg-slate-100 rounded" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="font-display font-semibold text-slate-900">
              {learners.length === 0 ? 'No learners registered yet' : 'No matching learners found'}
            </p>
            <p className="text-sm text-slate-500 mt-1">
              {learners.length === 0
                ? 'Start by registering the first adult learner in your community program.'
                : 'Try adjusting your search query or filter selections.'}
            </p>
            {learners.length === 0 ? (
              <button
                type="button"
                onClick={onRegister}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Register First Learner</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setVillageFilter('All');
                  setLanguageFilter('All');
                  setStatusFilter('All');
                }}
                className="mt-4 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">Learner ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Age / Gender</th>
                  <th className="py-3 px-4">Village & Language</th>
                  <th className="py-3 px-4 whitespace-nowrap">Contact</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Attendance</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Progress</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((learner) => (
                  <tr key={learner.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-blue-700 whitespace-nowrap tabular-nums">
                      {learner.id}
                    </td>
                    <td className="py-3 px-4 min-w-[160px]">
                      <button
                        type="button"
                        onClick={() => onViewDetail(learner.id)}
                        className="font-medium text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                      >
                        {learner.full_name}
                      </button>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Joined {formatDateDisplay(learner.registration_date)}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap tabular-nums">
                      {learner.age} · {learner.gender}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="text-slate-900">{learner.village_name}</p>
                      <p className="text-xs text-slate-500">{learner.preferred_language}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600 whitespace-nowrap tabular-nums">
                      {learner.contact_number || '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          learner.status === 'Completed'
                            ? 'text-emerald-700'
                            : learner.status === 'Paused'
                              ? 'text-amber-700'
                              : 'text-blue-700'
                        }`}
                      >
                        {learner.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 whitespace-nowrap tabular-nums">
                      {learner.total_sessions > 0 ? `${learner.attendance_rate}%` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-medium text-slate-900 whitespace-nowrap tabular-nums">
                      {learner.overall_progress}%
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onViewDetail(learner.id)}
                          aria-label={`View ${learner.full_name}`}
                          title="View profile"
                          className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(learner)}
                          aria-label={`Edit ${learner.full_name}`}
                          title="Edit learner"
                          className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(learner)}
                          aria-label={`Delete ${learner.full_name}`}
                          title="Delete learner"
                          className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 shadow-lg">
            <h3 id="delete-modal-title" className="font-display font-semibold text-lg text-slate-900">
              Delete learner record?
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              This will permanently remove{' '}
              <span className="font-semibold text-slate-900">{deleteTarget.full_name}</span>{' '}
              (<span className="font-mono text-xs">{deleteTarget.id}</span>) along with their
              attendance and learning progress history.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-sm font-medium cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Learner'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
