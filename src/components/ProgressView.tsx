import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Calculator, PenTool, Search, Smartphone, X } from 'lucide-react';
import {
  api,
  getDefaultScoreForLevel,
  getLevelBarColor,
  getLevelFromScore,
  getLevelTextColor,
} from '../lib/api';
import type { LearnerRecord, SkillLevel } from '../types';

interface ProgressViewProps {
  learners: LearnerRecord[];
  loading: boolean;
  initialEditLearner: LearnerRecord | null;
  onClearInitialEdit: () => void;
  onSaved: (learner: LearnerRecord) => void;
  onError: (msg: string) => void;
}

const LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

const CATEGORY_META = [
  {
    key: 'reading' as const,
    label: 'Reading',
    desc: 'Alphabet and word recognition',
    icon: BookOpen,
  },
  {
    key: 'writing' as const,
    label: 'Writing',
    desc: 'Letter and sentence formation',
    icon: PenTool,
  },
  {
    key: 'mathematics' as const,
    label: 'Mathematics',
    desc: 'Basic calculations',
    icon: Calculator,
  },
  {
    key: 'digital_literacy' as const,
    label: 'Digital Literacy',
    desc: 'Basic smartphone usage',
    icon: Smartphone,
  },
];

export function ProgressView({
  learners,
  loading,
  initialEditLearner,
  onClearInitialEdit,
  onSaved,
  onError,
}: ProgressViewProps) {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | SkillLevel>('All');
  const [editing, setEditing] = useState<LearnerRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [rLevel, setRLevel] = useState<SkillLevel>('Beginner');
  const [rScore, setRScore] = useState(30);
  const [wLevel, setWLevel] = useState<SkillLevel>('Beginner');
  const [wScore, setWScore] = useState(30);
  const [mLevel, setMLevel] = useState<SkillLevel>('Beginner');
  const [mScore, setMScore] = useState(30);
  const [dLevel, setDLevel] = useState<SkillLevel>('Beginner');
  const [dScore, setDScore] = useState(30);
  const [remarks, setRemarks] = useState('');

  const openEditor = useCallback((learner: LearnerRecord) => {
    setEditing(learner);
    setRLevel(learner.reading_level);
    setRScore(learner.reading_score);
    setWLevel(learner.writing_level);
    setWScore(learner.writing_score);
    setMLevel(learner.mathematics_level);
    setMScore(learner.mathematics_score);
    setDLevel(learner.digital_literacy_level);
    setDScore(learner.digital_literacy_score);
    setRemarks(learner.progress_remarks || '');
  }, []);

  useEffect(() => {
    if (initialEditLearner) {
      openEditor(initialEditLearner);
      onClearInitialEdit();
    }
  }, [initialEditLearner, openEditor, onClearInitialEdit]);

  const categorySummaries = useMemo(() => {
    return CATEGORY_META.map((cat) => {
      let sum = 0;
      let beginner = 0;
      let intermediate = 0;
      let advanced = 0;
      for (const l of learners) {
        const lvl = l[`${cat.key}_level`];
        sum += l[`${cat.key}_score`];
        if (lvl === 'Advanced') advanced += 1;
        else if (lvl === 'Intermediate') intermediate += 1;
        else beginner += 1;
      }
      return {
        ...cat,
        average: learners.length > 0 ? Math.round(sum / learners.length) : 0,
        beginner,
        intermediate,
        advanced,
      };
    });
  }, [learners]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return learners.filter((l) => {
      if (q) {
        const matches =
          l.full_name.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q) ||
          l.village_name.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (levelFilter !== 'All') {
        const overallLvl = getLevelFromScore(l.overall_progress);
        if (overallLvl !== levelFilter) return false;
      }
      return true;
    });
  }, [learners, search, levelFilter]);

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await api.updateProgress(editing.id, {
        reading_level: rLevel,
        reading_score: rScore,
        writing_level: wLevel,
        writing_score: wScore,
        mathematics_level: mLevel,
        mathematics_score: mScore,
        digital_literacy_level: dLevel,
        digital_literacy_score: dScore,
        remarks: remarks.trim(),
      });
      setEditing(null);
      onSaved(res.learner);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save learning progress.');
    } finally {
      setSaving(false);
    }
  };

  const renderCategoryEditor = (
    label: string,
    description: string,
    level: SkillLevel,
    score: number,
    setLevel: (v: SkillLevel) => void,
    setScore: (v: number) => void,
  ) => (
    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{label}</p>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
        <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
          {score}%
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => {
              setLevel(lvl);
              const scoreMatchesLevel =
                (lvl === 'Beginner' && score < 45) ||
                (lvl === 'Intermediate' && score >= 45 && score < 75) ||
                (lvl === 'Advanced' && score >= 75);
              if (!scoreMatchesLevel) {
                setScore(getDefaultScoreForLevel(lvl));
              }
            }}
            className={`px-2 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              level === lvl
                ? 'bg-blue-700 border-blue-700 text-white'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {lvl}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={100}
          value={score}
          onChange={(e) => {
            const val = Number(e.target.value);
            setScore(val);
            setLevel(getLevelFromScore(val));
          }}
          aria-label={`${label} score percentage`}
          className="flex-1 accent-blue-700 cursor-pointer"
        />
        <span className="text-[11px] text-slate-500 w-16 text-right tabular-nums">0–100%</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display font-bold text-xl text-slate-900">Learning Progress Tracker</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Assess every learner across Reading, Writing, Mathematics, and Digital Literacy
        </p>
      </div>

      {/* 4 Category Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {categorySummaries.map((cat) => {
          const Icon = cat.icon;
          return (
            <div key={cat.key} className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Icon className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                  {cat.label}
                </span>
                <span className="font-mono text-sm font-bold text-blue-700 tabular-nums">
                  {cat.average}%
                </span>
              </div>
              <p className="text-xs text-slate-500">{cat.desc}</p>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-700 rounded-full" style={{ width: `${cat.average}%` }} />
              </div>
              <p className="text-[11px] text-slate-500 tabular-nums pt-0.5">
                {cat.beginner} Beg · {cat.intermediate} Int · {cat.advanced} Adv
              </p>
            </div>
          );
        })}
      </div>

      {/* Search & Level Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search learner name, ID, village..."
            aria-label="Search learners in progress tracker"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                levelFilter === lvl ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Progress Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading && learners.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-12 bg-slate-100 rounded" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500">
            No learners match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 min-w-[175px]">Learner</th>
                  <th className="py-3 px-4 min-w-[135px]">Reading</th>
                  <th className="py-3 px-4 min-w-[135px]">Writing</th>
                  <th className="py-3 px-4 min-w-[135px]">Mathematics</th>
                  <th className="py-3 px-4 min-w-[145px]">Digital Literacy</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Overall</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((learner) => {
                  const skills: Array<{ level: SkillLevel; score: number }> = [
                    { level: learner.reading_level, score: learner.reading_score },
                    { level: learner.writing_level, score: learner.writing_score },
                    { level: learner.mathematics_level, score: learner.mathematics_score },
                    { level: learner.digital_literacy_level, score: learner.digital_literacy_score },
                  ];
                  return (
                    <tr key={learner.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{learner.full_name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono text-blue-700">{learner.id}</span> ·{' '}
                          {learner.village_name}
                        </p>
                      </td>
                      {skills.map((skill, idx) => (
                        <td key={idx} className="py-3 px-4">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className={`font-semibold ${getLevelTextColor(skill.level)}`}>
                              {skill.level}
                            </span>
                            <span className="font-mono text-slate-700 tabular-nums">{skill.score}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${getLevelBarColor(skill.level)}`}
                              style={{ width: `${skill.score}%` }}
                            />
                          </div>
                        </td>
                      ))}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {learner.overall_progress}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditor(learner)}
                          className="px-3.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Update
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Progress Update Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="progress-modal-title"
        >
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl shadow-lg my-auto overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 id="progress-modal-title" className="font-display font-semibold text-lg text-slate-900">
                  Update Progress — {editing.full_name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  <span className="font-mono text-blue-700">{editing.id}</span> · {editing.village_name} ·
                  Overall avg:{' '}
                  <span className="font-mono font-semibold text-slate-800 tabular-nums">
                    {Math.round((rScore + wScore + mScore + dScore) / 4)}%
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close progress editor"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {renderCategoryEditor('Reading', 'Alphabet and word recognition', rLevel, rScore, setRLevel, setRScore)}
                {renderCategoryEditor('Writing', 'Letter and sentence formation', wLevel, wScore, setWLevel, setWScore)}
                {renderCategoryEditor('Mathematics', 'Basic calculations', mLevel, mScore, setMLevel, setMScore)}
                {renderCategoryEditor('Digital Literacy', 'Basic smartphone usage', dLevel, dScore, setDLevel, setDScore)}
              </div>

              <div>
                <label htmlFor="progress-remarks" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Volunteer remarks <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  id="progress-remarks"
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Note strengths, recent milestones, or topics requiring revision..."
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 resize-none"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/60 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-medium cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Progress'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
