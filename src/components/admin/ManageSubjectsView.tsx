import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { Subject } from '../../types';
import { ConfirmModal } from '../ConfirmModal';

interface ManageSubjectsViewProps {
  subjects: Subject[];
  onAddSubject: (subject: Omit<Subject, 'id'>) => Promise<void>;
  onUpdateSubject: (subject: Subject) => Promise<void>;
  onDeleteSubject: (subjectId: string) => Promise<void>;
}

interface SubjectFormState {
  name: string;
  maxMarks: string;
  passingMarks: string;
}

const EMPTY_FORM: SubjectFormState = {
  name: '',
  maxMarks: '100',
  passingMarks: '40',
};

// Admin view to add, edit, and delete subjects with max and passing marks
export function ManageSubjectsView({
  subjects,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
}: ManageSubjectsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [form, setForm] = useState<SubjectFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);
  const [actionError, setActionError] = useState('');

  const openAddModal = () => {
    setEditingSubject(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (subject: Subject) => {
    setEditingSubject(subject);
    setForm({
      name: subject.name,
      maxMarks: String(subject.maxMarks),
      passingMarks: String(subject.passingMarks),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const maxMarks = Number(form.maxMarks);
    const passingMarks = Number(form.passingMarks);

    if (!name) {
      setFormError('Please enter a subject name.');
      return;
    }

    const duplicate = subjects.find(
      (s) =>
        s.name.trim().toLowerCase() === name.toLowerCase() &&
        s.id !== editingSubject?.id
    );
    if (duplicate) {
      setFormError(`Subject "${name}" already exists.`);
      return;
    }

    if (
      form.maxMarks.trim() === '' ||
      !Number.isInteger(maxMarks) ||
      maxMarks <= 0
    ) {
      setFormError('Maximum marks must be a whole number greater than 0.');
      return;
    }

    if (
      form.passingMarks.trim() === '' ||
      !Number.isInteger(passingMarks) ||
      passingMarks < 0 ||
      passingMarks > maxMarks
    ) {
      setFormError(
        `Passing marks must be a whole number between 0 and ${maxMarks}.`
      );
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (editingSubject) {
        await onUpdateSubject({
          id: editingSubject.id,
          name,
          maxMarks,
          passingMarks,
        });
      } else {
        await onAddSubject({ name, maxMarks, passingMarks });
      }
      setModalOpen(false);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save subject.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionError('');
    try {
      await onDeleteSubject(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to delete subject.'
      );
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          Configure TY Computer Science subjects, maximum marks, and minimum passing thresholds.
        </p>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Subject</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {/* Subjects Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {subjects.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              No subjects configured yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click "Add Subject" to create your first subject.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Subject Name</th>
                  <th className="px-4 py-3 text-right">Max Marks</th>
                  <th className="px-4 py-3 text-right">Passing Marks</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjects.map((subject) => (
                  <tr key={subject.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {subject.name}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {subject.maxMarks}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {subject.passingMarks}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(subject)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(subject)}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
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

      {/* Add / Edit Subject Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="subject-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2
                id="subject-modal-title"
                className="text-lg font-semibold text-slate-900"
              >
                {editingSubject ? 'Edit Subject' : 'Add Subject'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="sub-name"
                  className="block text-sm font-medium text-slate-700"
                >
                  Subject Name
                </label>
                <input
                  id="sub-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Cloud Computing"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sub-max"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Max Marks
                  </label>
                  <input
                    id="sub-max"
                    type="number"
                    min={1}
                    value={form.maxMarks}
                    onChange={(e) =>
                      setForm({ ...form, maxMarks: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sub-pass"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Passing Marks
                  </label>
                  <input
                    id="sub-pass"
                    type="number"
                    min={0}
                    value={form.passingMarks}
                    onChange={(e) =>
                      setForm({ ...form, passingMarks: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingSubject
                    ? 'Save Changes'
                    : 'Add Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Subject"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? Marks entered for this subject will be removed from student results.`
            : ''
        }
        confirmLabel="Delete Subject"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
