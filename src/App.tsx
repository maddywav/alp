import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { LearnersView } from './components/LearnersView';
import { AttendanceView } from './components/AttendanceView';
import { ProgressView } from './components/ProgressView';
import { ReportsView } from './components/ReportsView';
import { LearnerModal } from './components/LearnerModal';
import { LearnerDetailModal } from './components/LearnerDetailModal';
import { Toast, type ToastMessage } from './components/Toast';
import { api } from './lib/api';
import type { ActiveView, DashboardData, LearnerRecord } from './types';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [learners, setLearners] = useState<LearnerRecord[]>([]);
  const [learnersLoading, setLearnersLoading] = useState(true);
  const [learnersError, setLearnersError] = useState<string | null>(null);

  const [learnerModalOpen, setLearnerModalOpen] = useState(false);
  const [editingLearner, setEditingLearner] = useState<LearnerRecord | null>(null);
  const [detailLearnerId, setDetailLearnerId] = useState<string | null>(null);
  const [progressEditTarget, setProgressEditTarget] = useState<LearnerRecord | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const refreshDashboard = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const res = await api.getDashboard();
      setDashboardData(res);
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const refreshLearners = useCallback(async () => {
    setLearnersLoading(true);
    setLearnersError(null);
    try {
      const res = await api.getLearners();
      setLearners(res.learners);
    } catch (err) {
      setLearnersError(err instanceof Error ? err.message : 'Unable to load learners.');
    } finally {
      setLearnersLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshDashboard(), refreshLearners()]);
  }, [refreshDashboard, refreshLearners]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleOpenRegister = () => {
    setEditingLearner(null);
    setLearnerModalOpen(true);
  };

  const handleOpenEdit = (learner: LearnerRecord) => {
    setEditingLearner(learner);
    setLearnerModalOpen(true);
  };

  const handleLearnerSaved = async (learner: LearnerRecord, isEdit: boolean) => {
    await refreshAll();
    showToast(
      'success',
      isEdit
        ? `Updated ${learner.full_name} (${learner.id}).`
        : `Registered ${learner.full_name} with ID ${learner.id}.`,
    );
  };

  const handleLearnerDeleted = async (id: string, name: string) => {
    await refreshAll();
    showToast('success', `Removed ${name} (${id}) from the database.`);
  };

  const handleAttendanceSaved = async (message: string) => {
    await refreshAll();
    showToast('success', message);
  };

  const handleProgressSaved = async (learner: LearnerRecord) => {
    await refreshAll();
    showToast('success', `Saved learning progress for ${learner.full_name}.`);
  };

  const handleJumpToProgress = (learner: LearnerRecord) => {
    setProgressEditTarget(learner);
    setActiveView('progress');
  };

  const defaultToday = dashboardData?.today || new Date().toISOString().slice(0, 10);
  const defaultMonth = defaultToday.slice(0, 7);

  return (
    <>
      <AppShell
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
        onOpenRegisterModal={handleOpenRegister}
      >
        {activeView === 'dashboard' && (
          <DashboardView
            data={dashboardData}
            loading={dashboardLoading}
            error={dashboardError}
            onRetry={refreshDashboard}
            onNavigate={setActiveView}
            onOpenRegister={handleOpenRegister}
            onSelectLearner={setDetailLearnerId}
          />
        )}

        {activeView === 'learners' && (
          <LearnersView
            learners={learners}
            loading={learnersLoading}
            error={learnersError}
            onRetry={refreshLearners}
            onRegister={handleOpenRegister}
            onEdit={handleOpenEdit}
            onViewDetail={setDetailLearnerId}
            onDeleted={handleLearnerDeleted}
            onError={(msg) => showToast('error', msg)}
          />
        )}

        {activeView === 'attendance' && (
          <AttendanceView
            defaultDate={defaultToday}
            onSaved={handleAttendanceSaved}
            onError={(msg) => showToast('error', msg)}
          />
        )}

        {activeView === 'progress' && (
          <ProgressView
            learners={learners}
            loading={learnersLoading}
            initialEditLearner={progressEditTarget}
            onClearInitialEdit={() => setProgressEditTarget(null)}
            onSaved={handleProgressSaved}
            onError={(msg) => showToast('error', msg)}
          />
        )}

        {activeView === 'reports' && (
          <ReportsView
            defaultMonth={defaultMonth}
            onSelectLearner={setDetailLearnerId}
            onOpenProgress={handleJumpToProgress}
            onError={(msg) => showToast('error', msg)}
          />
        )}
      </AppShell>

      <LearnerModal
        open={learnerModalOpen}
        editingLearner={editingLearner}
        onClose={() => setLearnerModalOpen(false)}
        onSaved={handleLearnerSaved}
      />

      <LearnerDetailModal
        learnerId={detailLearnerId}
        onClose={() => setDetailLearnerId(null)}
        onEditLearner={handleOpenEdit}
        onOpenProgress={handleJumpToProgress}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
