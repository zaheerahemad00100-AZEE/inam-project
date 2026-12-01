import { useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Percent,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { MarksStore, Student, StudentResult, Subject } from '../../types';
import { exportAllStudentsToExcel } from '../../utils/excelUtils';
import { calculateStudentResult } from '../../utils/resultUtils';
import { MarksheetView } from '../MarksheetView';

interface DashboardViewProps {
  students: Student[];
  subjects: Subject[];
  marks: MarksStore;
}

// Admin Dashboard showing key stats, Excel export, and Top 3 toppers list
export function DashboardView({ students, subjects, marks }: DashboardViewProps) {
  const [selectedResult, setSelectedResult] = useState<StudentResult | null>(null);

  const results = students.map((student) =>
    calculateStudentResult(student, subjects, marks)
  );

  const totalStudents = results.length;
  const passCount = results.filter((r) => r.isPass).length;
  const failCount = totalStudents - passCount;
  const passPercentage =
    totalStudents > 0 ? ((passCount / totalStudents) * 100).toFixed(1) : '0.0';

  // Top 3 toppers ranked by percentage among passing students
  const toppers = results
    .filter((r) => r.isPass)
    .sort(
      (a, b) =>
        b.percentage - a.percentage ||
        a.student.rollNo.localeCompare(b.student.rollNo)
    )
    .slice(0, 3);

  if (selectedResult) {
    return (
      <MarksheetView
        result={selectedResult}
        backLabel="Back to Dashboard"
        onBack={() => setSelectedResult(null)}
      />
    );
  }

  const statCards = [
    {
      label: 'Total Students',
      value: totalStudents.toString(),
      subtext: 'Third Year CS',
      icon: Users,
      iconClass: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Pass Count',
      value: passCount.toString(),
      subtext: 'Cleared all subjects',
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Fail Count',
      value: failCount.toString(),
      subtext: 'Needs re-examination',
      icon: XCircle,
      iconClass: 'bg-red-50 text-red-600',
    },
    {
      label: 'Pass Percentage',
      value: `${passPercentage}%`,
      subtext: `${passCount} of ${totalStudents} passed`,
      icon: Percent,
      iconClass: 'bg-blue-50 text-blue-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Academic performance overview across all {totalStudents} registered TYCS students.
        </p>
        <button
          type="button"
          onClick={() => void exportAllStudentsToExcel(students, subjects, marks)}
          disabled={students.length === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
          <span>Download Excel</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-slate-500">
                  {card.label}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconClass}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {card.value}
              </div>
              <p className="mt-1 text-xs text-slate-500">{card.subtext}</p>
            </div>
          );
        })}
      </div>

      {/* Top 3 Toppers List */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Top 3 Toppers
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Ranked by overall percentage
          </span>
        </div>

        {toppers.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No passing students found yet. Enter marks to generate rankings.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-500">
                  <th className="px-6 py-3">Rank</th>
                  <th className="px-4 py-3">Roll No</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Division</th>
                  <th className="px-4 py-3 text-right">Total Marks</th>
                  <th className="px-4 py-3 text-right">Percentage</th>
                  <th className="px-4 py-3 text-right">Grade</th>
                  <th className="px-6 py-3 text-right">Marksheet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {toppers.map((item, index) => (
                  <tr key={item.student.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono font-semibold text-blue-600 tabular-nums">
                      #{index + 1}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-700 tabular-nums">
                      {item.student.rollNo}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {item.student.name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      Div {item.student.division} · {item.student.semester}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {item.totalObtained} / {item.totalMax}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {item.percentage.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-emerald-700">
                      {item.grade}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedResult(item)}
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50/50 px-2.5 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100/70"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
