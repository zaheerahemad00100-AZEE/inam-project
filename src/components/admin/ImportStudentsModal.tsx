import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  BulkImportResult,
  BulkImportRowInput,
  Student,
  Subject,
} from '../../types';
import {
  downloadImportTemplate,
  ExcelValidationReport,
  parseAndValidateExcelImport,
} from '../../utils/excelUtils';

interface ImportStudentsModalProps {
  isOpen: boolean;
  existingStudents: Student[];
  subjects: Subject[];
  onClose: () => void;
  onBulkImport: (rows: BulkImportRowInput[]) => Promise<BulkImportResult>;
}

// Modal for uploading, validating, and bulk importing students from Excel or CSV
export function ImportStudentsModal({
  isOpen,
  existingStudents,
  subjects,
  onClose,
  onBulkImport,
}: ImportStudentsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<ExcelValidationReport | null>(null);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [serverError, setServerError] = useState('');

  if (!isOpen) return null;

  const resetState = () => {
    setSelectedFileName('');
    setReport(null);
    setImportResult(null);
    setServerError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setImportResult(null);
    setServerError('');
    setParsing(true);

    try {
      const validation = await parseAndValidateExcelImport(
        file,
        existingStudents,
        subjects
      );
      setReport(validation);
    } catch {
      setServerError('Unable to read the selected file. Please try a valid Excel or CSV file.');
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!report || report.validRows.length === 0) return;

    setImporting(true);
    setServerError('');
    try {
      const res = await onBulkImport(report.validRows);
      // Combine pre-import client invalid rows with any server failures
      const combinedFailed = [
        ...report.invalidRows.map((row) => ({
          row: row.rowNumber,
          rollNo: row.rollNo,
          reason: row.error || 'Invalid row data',
        })),
        ...res.failed,
      ];
      setImportResult({
        ...res,
        failed: combinedFailed,
        summary: {
          total: report.totalRows,
          succeeded: res.summary.succeeded,
          failed: combinedFailed.length,
        },
      });
    } catch (err: unknown) {
      setServerError(
        err instanceof Error ? err.message : 'Failed to import students.'
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-lg">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="import-modal-title"
                className="text-lg font-semibold text-slate-900"
              >
                Import Students from Excel / CSV
              </h2>
              <p className="text-xs text-slate-500">
                Upload .xlsx, .xls, or .csv with Roll No, Name, Division, and Semester columns
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* File Upload + Template Bar */}
          {!importResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-600">
                  Required columns: <span className="font-mono font-medium text-slate-900">Roll No, Name, Division, Semester</span>
                </span>
                <button
                  type="button"
                  onClick={() => void downloadImportTemplate(subjects)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Sample Template (.xlsx)</span>
                </button>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-7 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/30">
                <Upload className="h-7 w-7 text-blue-600" />
                <span className="mt-2 text-sm font-semibold text-slate-900">
                  {selectedFileName
                    ? selectedFileName
                    : 'Choose an Excel (.xlsx, .xls) or CSV file'}
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  Optional subject columns matching configured subjects will also import marks
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
          )}

          {parsing && (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              <span>Validating uploaded file...</span>
            </div>
          )}

          {/* Header / File Format Errors */}
          {report?.fileError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{report.fileError}</span>
            </div>
          )}

          {report && report.missingColumns.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Missing required columns</p>
                <p className="mt-0.5 text-xs">
                  Please include the following columns in row 1:{' '}
                  <span className="font-mono font-semibold">
                    {report.missingColumns.join(', ')}
                  </span>
                </p>
              </div>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Pre-Import Validation Preview */}
          {report && !report.fileError && report.missingColumns.length === 0 && !importResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="text-xs text-slate-500">Total Rows</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {report.totalRows}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                  <div className="text-xs text-emerald-700">Valid Rows</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-emerald-800 tabular-nums">
                    {report.validRows.length}
                  </div>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/70 px-4 py-3">
                  <div className="text-xs text-red-700">Invalid / Duplicate</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-red-800 tabular-nums">
                    {report.invalidRows.length}
                  </div>
                </div>
              </div>

              {report.matchedSubjectNames.length > 0 && (
                <p className="text-xs text-slate-600">
                  Detected subject marks columns:{' '}
                  <span className="font-medium text-slate-900">
                    {report.matchedSubjectNames.join(', ')}
                  </span>
                </p>
              )}

              <div className="overflow-hidden rounded-lg border border-slate-200">
                <div className="max-h-64 overflow-y-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Row</th>
                        <th className="px-3 py-2.5">Roll No</th>
                        <th className="px-3 py-2.5">Name</th>
                        <th className="px-3 py-2.5">Division</th>
                        <th className="px-3 py-2.5">Semester</th>
                        <th className="px-3 py-2.5">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.previewRows.map((row) => (
                        <tr
                          key={`${row.rowNumber}-${row.rollNo}`}
                          className={row.isValid ? 'bg-white' : 'bg-red-50/70'}
                        >
                          <td className="px-3 py-2 font-mono text-slate-500 tabular-nums">
                            {row.rowNumber}
                          </td>
                          <td className="px-3 py-2 font-mono font-medium text-slate-900 tabular-nums">
                            {row.rollNo}
                          </td>
                          <td className="px-3 py-2 text-slate-900">{row.name}</td>
                          <td className="px-3 py-2 text-slate-700">{row.division}</td>
                          <td className="px-3 py-2 text-slate-700">{row.semester}</td>
                          <td className="px-3 py-2">
                            {row.isValid ? (
                              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Ready
                              </span>
                            ) : (
                              <span className="inline-flex items-start gap-1 font-medium text-red-700">
                                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>{row.error}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Post-Import Final Summary */}
          {importResult && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold">Import Completed</p>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    {importResult.summary.succeeded} of {importResult.summary.total} records imported successfully
                    {importResult.summary.failed > 0
                      ? `, ${importResult.summary.failed} skipped due to validation errors.`
                      : '.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="text-xs text-slate-500">Total Processed</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {importResult.summary.total}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                  <div className="text-xs text-emerald-700">Succeeded</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-emerald-800 tabular-nums">
                    {importResult.summary.succeeded}
                  </div>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/70 px-4 py-3">
                  <div className="text-xs text-red-700">Failed / Skipped</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-red-800 tabular-nums">
                    {importResult.summary.failed}
                  </div>
                </div>
              </div>

              {importResult.failed.length > 0 && (
                <div className="overflow-hidden rounded-lg border border-red-200">
                  <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800">
                    Failed Records ({importResult.failed.length})
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-red-100 bg-white">
                    {importResult.failed.map((item, idx) => (
                      <div
                        key={`${item.row}-${idx}`}
                        className="flex items-start justify-between gap-4 px-4 py-2.5 text-xs"
                      >
                        <div className="font-mono text-slate-700">
                          Row {item.row} · {item.rollNo}
                        </div>
                        <div className="text-right text-red-700">{item.reason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
          {importResult ? (
            <>
              <button
                type="button"
                onClick={resetState}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Import Another File
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={resetState}
                disabled={!selectedFileName || importing}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Clear
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmImport()}
                  disabled={
                    importing ||
                    parsing ||
                    !report ||
                    report.validRows.length === 0
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {importing
                      ? 'Importing...'
                      : `Import Valid Students${
                          report?.validRows.length
                            ? ` (${report.validRows.length})`
                            : ''
                        }`}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
