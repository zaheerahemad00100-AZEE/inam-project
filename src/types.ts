// Core data types for the TYCS Student Result Management System

export interface Student {
  id: string;
  rollNo: string;
  name: string;
  division: string;
  semester: string;
}

export interface Subject {
  id: string;
  name: string;
  maxMarks: number;
  passingMarks: number;
}

// Maps studentId -> { subjectId -> marksObtained }
export type MarksStore = Record<string, Record<string, number>>;

export interface SubjectMarkDetail {
  subject: Subject;
  obtained: number;
  isPass: boolean;
}

export type ResultGrade =
  | 'Distinction'
  | 'First Class'
  | 'Second Class'
  | 'Pass'
  | 'Fail';

export interface StudentResult {
  student: Student;
  subjectMarks: SubjectMarkDetail[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  isPass: boolean;
  grade: ResultGrade;
  failedCount: number;
}

export type AppRoute = 'public' | 'admin-login' | 'admin';

export type AdminSection =
  | 'dashboard'
  | 'students'
  | 'subjects'
  | 'marks';

export interface BulkImportRowInput {
  rowNumber: number;
  rollNo: string;
  name: string;
  division: string;
  semester: string;
  marks?: Record<string, number>;
}

export interface BulkImportFailure {
  row: number;
  rollNo: string;
  reason: string;
}

export interface BulkImportResult {
  imported: Student[];
  importedMarks: MarksStore;
  failed: BulkImportFailure[];
  summary: {
    total: number;
    succeeded: number;
    failed: number;
  };
}
