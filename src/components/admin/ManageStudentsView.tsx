import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BulkImportResult,
  BulkImportRowInput,
  MarksStore,
  Student,
  Subject,
} from '../../types';
import { exportAllStudentsToExcel } from '../../utils/excelUtils';
import { calculateStudentResult } from '../../utils/resultUtils';
import { ConfirmModal } from '../ConfirmModal';
import { MarksheetView } from '../MarksheetView';
import { ImportStudentsModal } from './ImportStudentsModal';

interface ManageStudentsViewProps {
  students: Student[];
  subjects: Subject[];
  marks: MarksStore;
  onAddStudent: (student: Omit<Student, 'id'>) => Promise<void>;
  onUpdateStudent: (student: Student) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
  onBulkImportStudents: (rows: BulkImportRowInput[]) => Promise<BulkImportResult>;
}

interface StudentFormState {
  rollNo: string;
  name: string;
  division: string;
  semester: string;
}

const EMPTY_FORM: StudentFormState = {
  rollNo: '',
  name: '',
  division: 'A',
  semester: 'Semester V',
};

// Admin view to search, add, edit, delete, import, export, and view/print student marksheets
export function ManageStudentsView({
  students,
  subjects,
  marks,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onBulkImportStudents,
}: ManageStudentsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [actionError, setActionError] = useState('');

  const filteredStudents = students.filter((student) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      student.name.toLowerCase().includes(q) ||
      student.rollNo.toLowerCase().includes(q) ||
      student.division.toLowerCase().includes(q) ||
      student.semester.toLowerCase().includes(q)
    );
  });

  const openAddModal = () => {
    setEditingStudent(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setForm({
      rollNo: student.rollNo,
      name: student.name,
      division: student.division,
      semester: student.semester,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const rollNo = form.rollNo.trim().toUpperCase();
    const name = form.name.trim();
    const division = form.division.trim();
    const semester = form.semester.trim();

    if (!rollNo || !name || !division || !semester) {
      setFormError('Please fill in all fields.');
      return;
    }

    const duplicate = students.find(
      (s) =>
        s.rollNo.trim().toLowerCase() === rollNo.toLowerCase() &&
        s.id !== editingStudent?.id
    );
    if (duplicate) {
      setFormError(`Roll number "${rollNo}" is already assigned to ${duplicate.name}.`);
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (editingStudent) {
        await onUpdateStudent({
          id: editingStudent.id,
          rollNo,
          name,
          division,
          semester,
        });
      } else {
        await onAddStudent({ rollNo, name, division, semester });
      }
      setModalOpen(false);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save student.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionError('');
    try {
      await onDeleteStudent(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to delete student.'
      );
      setDeleteTarget(null);
    }
  };

  // Show student marksheet inside admin view with Print & Download PDF
  if (viewingStudent) {
    const result = calculateStudentResult(viewingStudent, subjects, marks);
    return (
      <MarksheetView
        result={result}
        backLabel="Back to Students"
        onBack={() => setViewingStudent(null)}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar: Search & Actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by roll no or name..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void exportAllStudentsToExcel(students, subjects, marks)}
            disabled={students.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span>Download Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4 text-blue-600" />
            <span>Import Students</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {/* Students Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {filteredStudents.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              {students.length === 0
                ? 'No students added yet.'
                : 'No matching students found.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {students.length === 0
                ? 'Click "Add Student" or "Import Students" to add TYCS students.'
                : 'Try adjusting your search query.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Roll No</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Division</th>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono font-medium text-slate-900 tabular-nums">
                      {student.rollNo}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {student.name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      Division {student.division}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {student.semester}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingStudent(student)}
                          className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50/50 px-2.5 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100/70"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Result</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(student)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(student)}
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

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2
                id="student-modal-title"
                className="text-lg font-semibold text-slate-900"
              >
                {editingStudent ? 'Edit Student' : 'Add Student'}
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
                  htmlFor="stu-roll"
                  className="block text-sm font-medium text-slate-700"
                >
                  Roll Number
                </label>
                <input
                  id="stu-roll"
                  type="text"
                  value={form.rollNo}
                  onChange={(e) => setForm({ ...form, rollNo: e.target.value })}
                  placeholder="e.g. TYCS11"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="stu-name"
                  className="block text-sm font-medium text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="stu-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Meera Joshi"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="stu-division"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Division
                  </label>
                  <select
                    id="stu-division"
                    value={form.division}
                    onChange={(e) => setForm({ ...form, division: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                    {!['A', 'B', 'C'].includes(form.division) && form.division && (
                      <option value={form.division}>{form.division}</option>
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="stu-semester"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Semester
                  </label>
                  <select
                    id="stu-semester"
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="Semester V">Semester V</option>
                    <option value="Semester VI">Semester VI</option>
                    {!['Semester V', 'Semester VI'].includes(form.semester) &&
                      form.semester && (
                        <option value={form.semester}>{form.semester}</option>
                      )}
                  </select>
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
                    : editingStudent
                    ? 'Save Changes'
                    : 'Add Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      <ImportStudentsModal
        isOpen={importModalOpen}
        existingStudents={students}
        subjects={subjects}
        onClose={() => setImportModalOpen(false)}
        onBulkImport={onBulkImportStudents}
      />

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Student"
        message={
          deleteTarget
            ? `Are you sure you want to delete ${deleteTarget.name} (${deleteTarget.rollNo})? Their saved marks will also be removed.`
            : ''
        }
        confirmLabel="Delete Student"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
