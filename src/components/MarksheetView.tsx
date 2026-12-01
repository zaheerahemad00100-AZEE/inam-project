import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Printer,
  X,
  XCircle,
} from 'lucide-react';
import { StudentResult } from '../types';
import {
  createPrintablePdfUrl,
  downloadMarksheetPdf,
} from '../utils/pdfExport';

interface MarksheetViewProps {
  result: StudentResult;
  backLabel?: string;
  onBack?: () => void;
}

// Reusable marksheet card with Print-friendly view and automatic PDF download
export function MarksheetView({
  result,
  backLabel = 'Check Another Result',
  onBack,
}: MarksheetViewProps) {
  const [printMode, setPrintMode] = useState(false);
  const [printablePdfUrl, setPrintablePdfUrl] = useState<string | null>(null);
  const [downloadMessage, setDownloadMessage] = useState('');
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    setPrintMode(false);
    setPdfError('');
    setDownloadMessage('');
  }, [result.student.id]);

  useEffect(() => {
    return () => {
      if (printablePdfUrl) {
        URL.revokeObjectURL(printablePdfUrl);
      }
    };
  }, [printablePdfUrl]);

  const handleOpenPrint = () => {
    if (printablePdfUrl) {
      URL.revokeObjectURL(printablePdfUrl);
      setPrintablePdfUrl(null);
    }
    setPrintMode(true);
    setTimeout(() => {
      window.print();
    }, 80);

    void createPrintablePdfUrl(result)
      .then((url) => {
        setPrintablePdfUrl(url);
      })
      .catch(() => {
        // Printable fallback link stays omitted if generation fails; window.print still works
      });
  };

  const handleClosePrint = () => {
    setPrintMode(false);
    if (printablePdfUrl) {
      URL.revokeObjectURL(printablePdfUrl);
      setPrintablePdfUrl(null);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setPdfError('');
      const filename = await downloadMarksheetPdf(result);
      setDownloadMessage(`Downloaded ${filename}`);
      setTimeout(() => setDownloadMessage(''), 3500);
    } catch {
      setPdfError('Unable to generate PDF. Please try again.');
    }
  };

  const sheetCard = (
    <article className="print-sheet rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Institutional Header */}
      <div className="border-b border-slate-200 px-6 py-6 sm:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-blue-600">
              Nanded Education Society&apos;s Science College, Nanded
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              Statement of Marks
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Department of Computer Science · Third Year B.Sc. Computer Science (TYCS)
            </p>
          </div>

          <div className="sm:text-right">
            <span className="text-xs text-slate-500">Result Status</span>
            <div
              className={`mt-1 inline-flex items-center gap-1.5 text-base font-bold sm:justify-end ${
                result.isPass ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {result.isPass ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <XCircle className="h-5 w-5" />
              )}
              <span>{result.isPass ? 'PASS' : 'FAIL'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Student Details */}
      <div className="grid grid-cols-2 gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-4 sm:grid-cols-4 sm:px-8">
        <div>
          <div className="text-xs text-slate-500">Student Name</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900">
            {result.student.name}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Roll Number</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {result.student.rollNo}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Division</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900">
            Division {result.student.division}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Semester</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900">
            {result.student.semester}
          </div>
        </div>
      </div>

      {/* Subject-wise Marks Table */}
      <div className="overflow-x-auto px-6 py-6 sm:px-8">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
              <th className="py-2.5 pr-4">Subject</th>
              <th className="px-3 py-2.5 text-right">Max Marks</th>
              <th className="px-3 py-2.5 text-right">Passing Marks</th>
              <th className="px-3 py-2.5 text-right">Marks Obtained</th>
              <th className="py-2.5 pl-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.subjectMarks.map(({ subject, obtained, isPass }) => (
              <tr
                key={subject.id}
                className={!isPass ? 'bg-red-50/80 text-red-800' : 'text-slate-700'}
              >
                <td className="py-3 pr-4 font-medium">
                  <span
                    className={
                      !isPass ? 'font-semibold text-red-900' : 'text-slate-900'
                    }
                  >
                    {subject.name}
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">
                  {subject.maxMarks}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">
                  {subject.passingMarks}
                </td>
                <td
                  className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                    !isPass ? 'text-red-700' : 'text-slate-900'
                  }`}
                >
                  {obtained}
                </td>
                <td className="py-3 pl-4 text-right font-semibold">
                  {isPass ? (
                    <span className="inline-flex items-center justify-end gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Pass
                    </span>
                  ) : (
                    <span className="inline-flex items-center justify-end gap-1 text-red-700">
                      <XCircle className="h-3.5 w-3.5" />
                      Fail
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Overall Result Summary */}
      <div className="border-t border-slate-200 bg-slate-50/70 px-6 py-5 sm:px-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <div className="text-xs text-slate-500">Total Marks</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {result.totalObtained} / {result.totalMax}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Percentage</div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {result.percentage.toFixed(2)}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Grade</div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {result.grade}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Overall Result</div>
            <div
              className={`mt-1 text-lg font-bold ${
                result.isPass ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {result.isPass ? 'Pass' : 'Fail'}
            </div>
          </div>
        </div>

        {!result.isPass && result.failedCount > 0 && (
          <p className="mt-4 border-t border-slate-200 pt-3 text-xs text-red-700">
            Note: Overall result is marked as Fail because the student did not meet the minimum passing marks in {result.failedCount}{' '}
            {result.failedCount === 1 ? 'subject' : 'subjects'}.
          </p>
        )}
      </div>
    </article>
  );

  // Clean full-screen Print Preview overlay when Print button is clicked
  if (printMode) {
    return (
      <div className="print-modal-root fixed inset-0 z-50 overflow-y-auto bg-white">
        <div className="no-print sticky top-0 z-10 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">Print-Friendly Format</span>
              <span className="hidden md:inline"> · Use Ctrl+P / Cmd+P or Open Printable PDF</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <Printer className="h-4 w-4" />
                <span>Print Now</span>
              </button>
              {printablePdfUrl && (
                <a
                  href={printablePdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Open Printable PDF</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={handleClosePrint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <X className="h-4 w-4" />
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-3xl p-4 sm:p-8">{sheetCard}</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Action Buttons above Marksheet */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{backLabel}</span>
          </button>
        ) : (
          <div />
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenPrint}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {pdfError && (
        <div
          role="alert"
          className="no-print flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700"
        >
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{pdfError}</span>
        </div>
      )}

      {downloadMessage && (
        <div
          role="status"
          className="no-print flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{downloadMessage}</span>
        </div>
      )}

      {sheetCard}
    </div>
  );
}
