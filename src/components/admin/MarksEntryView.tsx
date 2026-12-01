import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Loader2, Printer, Save } from 'lucide-react';
import { MarksStore, Student, Subject } from '../../types';
import { downloadMarksheetPdf } from '../../utils/pdfExport';
import { calculateStudentResult, computeGrade } from '../../utils/resultUtils';
import { MarksheetView } from '../MarksheetView';

interface MarksEntryViewProps {
  students: Student[];
  subjects: Subject[];
  marks: MarksStore;
  onSaveStudentMarks: (
    studentId: string,
    studentMarks: Record<string, number>
  ) => Promise<void>;
}

// Admin view to select a student, enter marks per subject with validation, and save
export function MarksEntryView({
  students,
  subjects,
  marks,
  onSaveStudentMarks,
}: MarksEntryViewProps) {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    students[0]?.id || ''
  );
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');
  const [previewMarksheet, setPreviewMarksheet] = useState(false);

  // Keep selected student valid if students list changes
  useEffect(() => {
    if (
      students.length > 0 &&
      !students.some((s) => s.id === selectedStudentId)
    ) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  // Populate draft input values whenever selected student or subjects change
  useEffect(() => {
    if (!selectedStudentId) return;
    const studentMarks = marks[selectedStudentId] || {};
    const initial: Record<string, string> = {};
    subjects.forEach((subject) => {
      const value = studentMarks[subject.id];
      initial[subject.id] =
        typeof value === 'number' && !Number.isNaN(value) ? String(value) : '';
    });
    setDraftInputs(initial);
    setFieldErrors({});
    setSaveSuccess('');
    setSaveError('');
    setPreviewMarksheet(false);
  }, [selectedStudentId, subjects, marks]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  const validateValue = (rawValue: string, subject: Subject): string => {
    if (rawValue.trim() === '') {
      return 'Marks are required.';
    }
    const num = Number(rawValue);
    if (!Number.isFinite(num)) {
      return 'Enter a valid number.';
    }
    if (!Number.isInteger(num)) {
      return 'Enter a whole number.';
    }
    if (num < 0) {
      return 'Marks cannot be negative.';
    }
    if (num > subject.maxMarks) {
      return `Marks cannot exceed ${subject.maxMarks}.`;
    }
    return '';
  };

  const handleInputChange = (subject: Subject, value: string) => {
    setDraftInputs((prev) => ({ ...prev, [subject.id]: value }));
    setSaveSuccess('');
    setSaveError('');
    const err = validateValue(value, subject);
    setFieldErrors((prev) => ({ ...prev, [subject.id]: err }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    const errors: Record<string, string> = {};
    const parsedMarks: Record<string, number> = {};

    subjects.forEach((subject) => {
      const raw = draftInputs[subject.id] ?? '';
      const err = validateValue(raw, subject);
      if (err) {
        errors[subject.id] = err;
      } else {
        parsedMarks[subject.id] = Number(raw);
      }
    });

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setSaveSuccess('');
      return;
    }

    setSaving(true);
    setSaveSuccess('');
    setSaveError('');
    try {
      await onSaveStudentMarks(selectedStudent.id, parsedMarks);
      setSaveSuccess(`Marks saved successfully for ${selectedStudent.name}.`);
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error ? err.message : 'Unable to save marks.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (students.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-slate-700">
          No students available.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Add students in Manage Students before entering marks.
        </p>
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-slate-700">
          No subjects configured.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Add subjects in Manage Subjects before entering marks.
        </p>
      </div>
    );
  }

  // Live preview calculations from current inputs
  const totalMax = subjects.reduce((sum, s) => sum + s.maxMarks, 0);
  const totalObtained = subjects.reduce((sum, s) => {
    const val = Number(draftInputs[s.id]);
    if (
      draftInputs[s.id]?.trim() !== '' &&
      !Number.isNaN(val) &&
      val >= 0 &&
      val <= s.maxMarks
    ) {
      return sum + val;
    }
    return sum;
  }, 0);
  const percentage =
    totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
  const allSubjectsPassed = subjects.every((s) => {
    const val = Number(draftInputs[s.id]);
    return (
      draftInputs[s.id]?.trim() !== '' &&
      !Number.isNaN(val) &&
      val >= s.passingMarks &&
      val <= s.maxMarks
    );
  });
  const isPass = allSubjectsPassed && percentage >= 40;
  const grade = computeGrade(percentage, allSubjectsPassed);

  if (previewMarksheet && selectedStudent) {
    const liveMarks: MarksStore = {
      [selectedStudent.id]: Object.fromEntries(
        subjects.map((s) => {
          const val = Number(draftInputs[s.id]);
          const valid =
            draftInputs[s.id]?.trim() !== '' &&
            !Number.isNaN(val) &&
            val >= 0 &&
            val <= s.maxMarks;
          return [s.id, valid ? Math.round(val) : (marks[selectedStudent.id]?.[s.id] ?? 0)];
        })
      ),
    };
    const result = calculateStudentResult(selectedStudent, subjects, liveMarks);
    return (
      <MarksheetView
        result={result}
        backLabel="Back to Marks Entry"
        onBack={() => setPreviewMarksheet(false)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Student Selection Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:max-w-md">
            <label
              htmlFor="select-student"
              className="block text-sm font-medium text-slate-700"
            >
              Select Student
            </label>
            <select
              id="select-student"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.rollNo} — {student.name} (Div {student.division})
                </option>
              ))}
            </select>
          </div>

          {selectedStudent && (
            <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
              <div className="text-xs text-slate-500">
                <span>{selectedStudent.rollNo}</span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span>Division {selectedStudent.division}</span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span>{selectedStudent.semester}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewMarksheet(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Result</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setSaveError('');
                      const liveMarks: MarksStore = {
                        [selectedStudent.id]: Object.fromEntries(
                          subjects.map((s) => {
                            const val = Number(draftInputs[s.id]);
                            const valid =
                              draftInputs[s.id]?.trim() !== '' &&
                              Number.isFinite(val) &&
                              val >= 0 &&
                              val <= s.maxMarks;
                            return [
                              s.id,
                              valid
                                ? Math.round(val)
                                : (marks[selectedStudent.id]?.[s.id] ?? 0),
                            ];
                          })
                        ),
                      };
                      const filename = await downloadMarksheetPdf(
                        calculateStudentResult(selectedStudent, subjects, liveMarks)
                      );
                      setSaveSuccess(`Downloaded ${filename}`);
                    } catch {
                      setSaveError('Unable to generate PDF. Please try again.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100/70 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Marks Form */}
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Subject-wise Marks
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Enter marks between 0 and each subject&apos;s maximum marks.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {subjects.map((subject) => {
            const rawVal = draftInputs[subject.id] ?? '';
            const err = fieldErrors[subject.id];
            const numVal = Number(rawVal);
            const isFilled = rawVal.trim() !== '' && !Number.isNaN(numVal);
            const isFailMark =
              isFilled && !err && numVal < subject.passingMarks;

            return (
              <div
                key={subject.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <label
                    htmlFor={`mark-${subject.id}`}
                    className="block text-sm font-medium text-slate-900"
                  >
                    {subject.name}
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Passing: <span className="font-mono">{subject.passingMarks}</span> · Max:{' '}
                    <span className="font-mono">{subject.maxMarks}</span>
                  </p>
                </div>

                <div className="w-full sm:w-56">
                  <div className="flex items-center gap-2">
                    <input
                      id={`mark-${subject.id}`}
                      type="number"
                      step={1}
                      min={0}
                      max={subject.maxMarks}
                      value={rawVal}
                      onChange={(e) =>
                        handleInputChange(subject, e.target.value)
                      }
                      placeholder={`0 - ${subject.maxMarks}`}
                      className={`w-full rounded-lg border px-3 py-2 font-mono text-sm tabular-nums focus:outline-none focus:ring-2 ${
                        err
                          ? 'border-red-300 bg-red-50/40 text-red-900 focus:border-red-500 focus:ring-red-500/20'
                          : isFailMark
                          ? 'border-red-300 bg-red-50/30 text-red-700 focus:border-blue-600 focus:ring-blue-600/20'
                          : 'border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:ring-blue-600/20'
                      }`}
                    />
                    <span className="w-12 shrink-0 text-right font-mono text-xs text-slate-400">
                      / {subject.maxMarks}
                    </span>
                  </div>

                  {err ? (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{err}</span>
                    </p>
                  ) : isFailMark ? (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      Below passing marks ({subject.passingMarks})
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Result Preview + Save Action */}
        <div className="border-t border-slate-200 bg-slate-50/70 px-6 py-5">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="grid grid-cols-2 gap-6 sm:flex sm:items-center sm:gap-8">
              <div>
                <div className="text-xs text-slate-500">Total</div>
                <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {totalObtained} / {totalMax}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Percentage</div>
                <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {percentage.toFixed(2)}%
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Grade</div>
                <div className="text-base font-bold text-slate-900">{grade}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Status</div>
                <div
                  className={`text-base font-bold ${
                    isPass ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {isPass ? 'Pass' : 'Fail'}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{saving ? 'Saving...' : 'Save Marks'}</span>
            </button>
          </div>

          {saveError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {saveSuccess && (
            <div
              role="status"
              className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{saveSuccess}</span>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
