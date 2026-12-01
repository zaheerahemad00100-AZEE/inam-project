import {
  BulkImportRowInput,
  MarksStore,
  Student,
  Subject,
} from '../types';
import { calculateStudentResult } from './resultUtils';

// Export all students' records, subject-wise marks, and performance summary to .xlsx
export async function exportAllStudentsToExcel(
  students: Student[],
  subjects: Subject[],
  marks: MarksStore
): Promise<void> {
  const XLSX = await import('xlsx');
  const rows = students.map((student) => {
    const result = calculateStudentResult(student, subjects, marks);
    const row: Record<string, string | number> = {
      'Roll No': student.rollNo,
      'Student Name': student.name,
      Division: student.division,
      Semester: student.semester,
    };

    for (const detail of result.subjectMarks) {
      row[`${detail.subject.name} (/${detail.subject.maxMarks})`] =
        detail.obtained;
    }

    const failedSubjects = result.subjectMarks
      .filter((d) => !d.isPass)
      .map((d) => d.subject.name)
      .join(', ');

    row['Total Marks'] = result.totalObtained;
    row['Max Marks'] = result.totalMax;
    row['Percentage (%)'] = Number(result.percentage.toFixed(2));
    row['Grade'] = result.grade;
    row['Result Status'] = result.isPass ? 'Pass' : 'Fail';
    row['Failed Subjects'] = failedSubjects || 'None';

    return row;
  });

  const workbook = XLSX.utils.book_new();
  const studentSheet = XLSX.utils.json_to_sheet(rows);

  // Auto-size columns cleanly
  const headers = rows.length > 0 ? Object.keys(rows[0]) : ['Roll No', 'Student Name', 'Division', 'Semester'];
  studentSheet['!cols'] = headers.map((header) => {
    const maxLen = Math.max(
      header.length,
      ...rows.map((r) => String(r[header] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 34) };
  });

  XLSX.utils.book_append_sheet(workbook, studentSheet, 'Student Results');

  // Second sheet summarizing configured subjects
  const subjectRows =
    subjects.length > 0
      ? subjects.map((s) => ({
          'Subject Name': s.name,
          'Max Marks': s.maxMarks,
          'Passing Marks': s.passingMarks,
        }))
      : [{ 'Subject Name': 'No subjects configured', 'Max Marks': 0, 'Passing Marks': 0 }];
  const subjectSheet = XLSX.utils.json_to_sheet(subjectRows);
  subjectSheet['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(workbook, subjectSheet, 'Subjects');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `TYCS_Student_Results_${dateTag}.xlsx`);
}

// Download a ready-to-fill Excel template for bulk student import
export async function downloadImportTemplate(subjects: Subject[]): Promise<void> {
  const XLSX = await import('xlsx');
  const baseRow1: Record<string, string | number> = {
    'Roll No': 'TYCS11',
    Name: 'Meera Joshi',
    Division: 'A',
    Semester: 'Semester V',
  };
  const baseRow2: Record<string, string | number> = {
    'Roll No': 'TYCS12',
    Name: 'Arjun Nair',
    Division: 'B',
    Semester: 'Semester V',
  };

  subjects.forEach((sub) => {
    baseRow1[sub.name] = 75;
    baseRow2[sub.name] = 68;
  });

  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet([baseRow1, baseRow2]);
  const headers = Object.keys(baseRow1);
  sheet['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 4, 15) }));
  XLSX.utils.book_append_sheet(workbook, sheet, 'Students');
  XLSX.writeFile(workbook, 'TYCS_Students_Import_Template.xlsx');
}

export interface ParsedRowPreview {
  rowNumber: number;
  rollNo: string;
  name: string;
  division: string;
  semester: string;
  marks?: Record<string, number>;
  isValid: boolean;
  error?: string;
}

export interface ExcelValidationReport {
  fileError?: string;
  missingColumns: string[];
  totalRows: number;
  validRows: BulkImportRowInput[];
  invalidRows: ParsedRowPreview[];
  previewRows: ParsedRowPreview[];
  matchedSubjectNames: string[];
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const PRIMARY_ROLL_ALIASES = new Set(['rollno', 'rollnumber', 'studentid']);
const FALLBACK_ROLL_ALIASES = new Set(['roll', 'id']);
const NAME_ALIASES = new Set(['name', 'studentname', 'fullname']);
const DIVISION_ALIASES = new Set(['division', 'div']);
const SEMESTER_ALIASES = new Set(['semester', 'sem']);

// Parse and validate .xlsx, .xls, or .csv upload before sending to server
export async function parseAndValidateExcelImport(
  file: File,
  existingStudents: Student[],
  subjects: Subject[]
): Promise<ExcelValidationReport> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    return {
      fileError: 'Unsupported file format. Please upload an .xlsx, .xls, or .csv file.',
      missingColumns: [],
      totalRows: 0,
      validRows: [],
      invalidRows: [],
      previewRows: [],
      matchedSubjectNames: [],
    };
  }

  const XLSX = await import('xlsx');

  let workbook: import('xlsx').WorkBook;
  try {
    const buffer = await file.arrayBuffer();
    workbook = XLSX.read(buffer, { type: 'array' });
  } catch {
    return {
      fileError: 'Could not read the uploaded file. Please check that it is a valid Excel or CSV file.',
      missingColumns: [],
      totalRows: 0,
      validRows: [],
      invalidRows: [],
      previewRows: [],
      matchedSubjectNames: [],
    };
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return {
      fileError: 'The uploaded workbook contains no sheets.',
      missingColumns: [],
      totalRows: 0,
      validRows: [],
      invalidRows: [],
      previewRows: [],
      matchedSubjectNames: [],
    };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
  });

  const nonEmptyRows = rawMatrix
    .map((rowArr, idx) => ({ rowArr, excelRowNumber: idx + 1 }))
    .filter(({ rowArr }) =>
      rowArr.some((cell) => String(cell ?? '').trim() !== '')
    );

  if (nonEmptyRows.length === 0) {
    return {
      fileError: 'The uploaded sheet is empty.',
      missingColumns: [],
      totalRows: 0,
      validRows: [],
      invalidRows: [],
      previewRows: [],
      matchedSubjectNames: [],
    };
  }

  const headerRow = nonEmptyRows[0].rowArr.map((cell) => String(cell ?? '').trim());
  let rollColIdx = -1;
  let nameColIdx = -1;
  let divColIdx = -1;
  let semColIdx = -1;

  const subjectColumnMap = new Map<number, Subject>();
  const subjectLookup = new Map<string, Subject>();
  for (const sub of subjects) {
    subjectLookup.set(normalizeHeader(sub.name), sub);
  }

  // First pass: match primary column names so generic "ID" never shadows "Roll No"
  headerRow.forEach((rawHeader, idx) => {
    const norm = normalizeHeader(rawHeader);
    if (!norm) return;
    if (rollColIdx === -1 && PRIMARY_ROLL_ALIASES.has(norm)) {
      rollColIdx = idx;
    } else if (nameColIdx === -1 && NAME_ALIASES.has(norm)) {
      nameColIdx = idx;
    } else if (divColIdx === -1 && DIVISION_ALIASES.has(norm)) {
      divColIdx = idx;
    } else if (semColIdx === -1 && SEMESTER_ALIASES.has(norm)) {
      semColIdx = idx;
    }
  });

  // Second pass: fallback roll aliases and subject columns
  headerRow.forEach((rawHeader, idx) => {
    const norm = normalizeHeader(rawHeader);
    if (!norm) return;
    if (idx === rollColIdx || idx === nameColIdx || idx === divColIdx || idx === semColIdx) {
      return;
    }
    if (rollColIdx === -1 && FALLBACK_ROLL_ALIASES.has(norm)) {
      rollColIdx = idx;
      return;
    }
    const stripped = rawHeader.replace(/\s*\(\/\d+\)\s*$/, '');
    const matchedSub =
      subjectLookup.get(norm) || subjectLookup.get(normalizeHeader(stripped));
    if (matchedSub) {
      subjectColumnMap.set(idx, matchedSub);
    }
  });

  const missingColumns: string[] = [];
  if (rollColIdx === -1) missingColumns.push('Roll No');
  if (nameColIdx === -1) missingColumns.push('Name');
  if (divColIdx === -1) missingColumns.push('Division');
  if (semColIdx === -1) missingColumns.push('Semester');

  if (missingColumns.length > 0) {
    return {
      missingColumns,
      totalRows: 0,
      validRows: [],
      invalidRows: [],
      previewRows: [],
      matchedSubjectNames: [],
    };
  }

  const dataRows = nonEmptyRows.slice(1);
  if (dataRows.length === 0) {
    return {
      fileError: 'No student rows found below the header row.',
      missingColumns: [],
      totalRows: 0,
      validRows: [],
      invalidRows: [],
      previewRows: [],
      matchedSubjectNames: Array.from(subjectColumnMap.values()).map((s) => s.name),
    };
  }

  const existingRollSet = new Set(
    existingStudents.map((s) => s.rollNo.trim().toLowerCase())
  );
  const seenInFile = new Map<string, number>();

  const validRows: BulkImportRowInput[] = [];
  const invalidRows: ParsedRowPreview[] = [];
  const previewRows: ParsedRowPreview[] = [];

  dataRows.forEach(({ rowArr, excelRowNumber }) => {
    const rowNumber = excelRowNumber;
    const getCell = (colIdx: number) =>
      colIdx >= 0 && colIdx < rowArr.length
        ? String(rowArr[colIdx] ?? '').trim()
        : '';

    const rawRoll = getCell(rollColIdx).toUpperCase();
    const rawName = getCell(nameColIdx);
    const rawDiv = getCell(divColIdx);
    const rawSem = getCell(semColIdx);

    // Normalize common division prefix ("Div A" -> "A")
    const division = rawDiv.replace(/^div(?:ision)?\s+/i, '').trim();
    const semester = rawSem;

    const errors: string[] = [];
    if (!rawRoll) errors.push('Missing Roll No');
    if (!rawName) errors.push('Missing Name');
    if (!division) errors.push('Missing Division');
    if (!semester) errors.push('Missing Semester');

    if (rawRoll) {
      const lowerRoll = rawRoll.toLowerCase();
      if (existingRollSet.has(lowerRoll)) {
        errors.push(`Duplicate Roll No "${rawRoll}" already exists in database`);
      } else if (seenInFile.has(lowerRoll)) {
        errors.push(
          `Duplicate Roll No "${rawRoll}" in file (first seen on row ${seenInFile.get(
            lowerRoll
          )})`
        );
      } else {
        seenInFile.set(lowerRoll, rowNumber);
      }
    }

    const rowMarks: Record<string, number> = {};
    let hasAnyMarks = false;
    subjectColumnMap.forEach((subject, colIdx) => {
      const rawMark = getCell(colIdx);
      if (rawMark === '') return;
      hasAnyMarks = true;
      const numeric = Number(rawMark);
      if (!Number.isFinite(numeric)) {
        errors.push(`Invalid mark "${rawMark}" for ${subject.name}`);
      } else if (numeric < 0 || numeric > subject.maxMarks) {
        errors.push(
          `${subject.name} marks (${numeric}) must be between 0 and ${subject.maxMarks}`
        );
      } else {
        rowMarks[subject.id] = Math.round(numeric);
      }
    });

    if (errors.length > 0) {
      const invalidPreview: ParsedRowPreview = {
        rowNumber,
        rollNo: rawRoll || '—',
        name: rawName || '—',
        division: division || '—',
        semester: semester || '—',
        isValid: false,
        error: errors.join('; '),
      };
      invalidRows.push(invalidPreview);
      previewRows.push(invalidPreview);
    } else {
      const validItem: BulkImportRowInput = {
        rowNumber,
        rollNo: rawRoll,
        name: rawName,
        division,
        semester,
        ...(hasAnyMarks ? { marks: rowMarks } : {}),
      };
      validRows.push(validItem);
      previewRows.push({
        ...validItem,
        isValid: true,
      });
    }
  });

  return {
    missingColumns: [],
    totalRows: dataRows.length,
    validRows,
    invalidRows,
    previewRows,
    matchedSubjectNames: Array.from(subjectColumnMap.values()).map((s) => s.name),
  };
}
