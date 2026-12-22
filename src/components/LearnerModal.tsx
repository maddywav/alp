import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api, COMMON_LANGUAGES, type LearnerFormInput } from '../lib/api';
import type { Gender, LearnerRecord, LearnerStatus } from '../types';

interface LearnerModalProps {
  open: boolean;
  editingLearner: LearnerRecord | null;
  onClose: () => void;
  onSaved: (learner: LearnerRecord, isEdit: boolean) => void;
}

export function LearnerModal({
  open,
  editingLearner,
  onClose,
  onSaved,
}: LearnerModalProps) {
  const [nextId, setNextId] = useState('ALP-2026-001');
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('Female');
  const [villageName, setVillageName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('Kannada');
  const [registrationDate, setRegistrationDate] = useState('');
  const [status, setStatus] = useState<LearnerStatus>('Enrolled');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingLearner) {
      setNextId(editingLearner.id);
      setFullName(editingLearner.full_name);
      setAge(String(editingLearner.age));
      setGender(editingLearner.gender);
      setVillageName(editingLearner.village_name);
      setContactNumber(editingLearner.contact_number);
      setPreferredLanguage(editingLearner.preferred_language);
      setRegistrationDate(editingLearner.registration_date);
      setStatus(editingLearner.status);
      setNotes(editingLearner.notes);
    } else {
      setFullName('');
      setAge('');
      setGender('Female');
      setVillageName('');
      setContactNumber('');
      setPreferredLanguage('Kannada');
      setStatus('Enrolled');
      setNotes('');
      const todayFallback = new Date().toISOString().slice(0, 10);
      setRegistrationDate(todayFallback);

      api
        .getNextLearnerId()
        .then((res) => {
          setNextId(res.nextId);
          setRegistrationDate(res.today);
        })
        .catch(() => {
          // Keep fallback preview ID; server always assigns authoritative ID
        });
    }
  }, [open, editingLearner]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAge = Number.parseInt(age, 10);
    if (fullName.trim().length < 2) {
      setError('Please enter the learner’s full name.');
      return;
    }
    if (!Number.isInteger(parsedAge) || parsedAge < 15 || parsedAge > 120) {
      setError('Please enter a valid age between 15 and 120.');
      return;
    }
    if (villageName.trim().length < 2) {
      setError('Please enter the village name.');
      return;
    }
    if (!preferredLanguage.trim()) {
      setError('Please choose a preferred language.');
      return;
    }
    if (!registrationDate) {
      setError('Please select a registration date.');
      return;
    }

    const payload: LearnerFormInput = {
      full_name: fullName.trim(),
      age: parsedAge,
      gender,
      village_name: villageName.trim(),
      contact_number: contactNumber.trim(),
      preferred_language: preferredLanguage.trim(),
      registration_date: registrationDate,
      status,
      notes: notes.trim(),
    };

    setSubmitting(true);
    try {
      if (editingLearner) {
        const res = await api.updateLearner(editingLearner.id, payload);
        onSaved(res.learner, true);
      } else {
        const res = await api.createLearner(payload);
        onSaved(res.learner, false);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save learner record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="learner-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl shadow-lg my-auto overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="learner-modal-title" className="font-display font-semibold text-lg text-slate-900">
              {editingLearner ? 'Edit Learner Record' : 'Register New Learner'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Learner ID: <span className="font-mono font-medium text-blue-700">{nextId}</span>
              {!editingLearner && ' · Generated automatically on save'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="learner-full-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Full name <span className="text-red-600">*</span>
              </label>
              <input
                id="learner-full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Lakshmi Devi"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="learner-age" className="block text-sm font-medium text-slate-700 mb-1.5">
                Age <span className="text-red-600">*</span>
              </label>
              <input
                id="learner-age"
                type="number"
                min={15}
                max={120}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g., 42"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="learner-gender" className="block text-sm font-medium text-slate-700 mb-1.5">
                Gender <span className="text-red-600">*</span>
              </label>
              <select
                id="learner-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="learner-village" className="block text-sm font-medium text-slate-700 mb-1.5">
                Village name <span className="text-red-600">*</span>
              </label>
              <input
                id="learner-village"
                type="text"
                required
                value={villageName}
                onChange={(e) => setVillageName(e.target.value)}
                placeholder="e.g., Bantwal"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="learner-language" className="block text-sm font-medium text-slate-700 mb-1.5">
                Preferred language <span className="text-red-600">*</span>
              </label>
              <input
                id="learner-language"
                type="text"
                list="language-suggestions"
                required
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
                placeholder="e.g., Kannada"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
              <datalist id="language-suggestions">
                {COMMON_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="learner-contact" className="block text-sm font-medium text-slate-700 mb-1.5">
                Contact number <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="learner-contact"
                type="tel"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="e.g., 9845012345"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="learner-reg-date" className="block text-sm font-medium text-slate-700 mb-1.5">
                Registration date <span className="text-red-600">*</span>
              </label>
              <input
                id="learner-reg-date"
                type="date"
                required
                value={registrationDate}
                onChange={(e) => setRegistrationDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            {editingLearner && (
              <div className="sm:col-span-2">
                <label htmlFor="learner-status" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Enrollment status
                </label>
                <select
                  id="learner-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LearnerStatus)}
                  className="w-full sm:w-1/2 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                >
                  <option value="Enrolled">Enrolled</option>
                  <option value="Completed">Completed</option>
                  <option value="Paused">Paused</option>
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label htmlFor="learner-notes" className="block text-sm font-medium text-slate-700 mb-1.5">
                Learning goals or volunteer notes <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="learner-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Wants to read bus signs and send voice notes on a smartphone."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 resize-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'Saving...' : editingLearner ? 'Save Changes' : 'Save Learner'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
