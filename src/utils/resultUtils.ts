import {
  MarksStore,
  ResultGrade,
  Student,
  StudentResult,
  Subject,
  SubjectMarkDetail,
} from '../types';

// Compute grade from percentage and overall pass status
export function computeGrade(
  percentage: number,
  allSubjectsPassed: boolean
): ResultGrade {
  if (!allSubjectsPassed || percentage < 40) {
    return 'Fail';
  }
  if (percentage >= 75) return 'Distinction';
  if (percentage >= 60) return 'First Class';
  if (percentage >= 50) return 'Second Class';
  return 'Pass';
}

// Calculate complete marksheet details for a student
export function calculateStudentResult(
  student: Student,
  subjects: Subject[],
  marksStore: MarksStore
): StudentResult {
  const studentMarks = marksStore[student.id] || {};

  const subjectMarks: SubjectMarkDetail[] = subjects.map((subject) => {
    const raw = studentMarks[subject.id];
    const obtained = typeof raw === 'number' && !Number.isNaN(raw) ? raw : 0;
    const isPass = obtained >= subject.passingMarks;
    return {
      subject,
      obtained,
      isPass,
    };
  });

  const totalObtained = subjectMarks.reduce((sum, item) => sum + item.obtained, 0);
  const totalMax = subjects.reduce((sum, sub) => sum + sub.maxMarks, 0);
  const percentage =
    totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;

  const failedCount = subjectMarks.filter((item) => !item.isPass).length;
  // Rule: If a student fails in any one subject (or percentage < 40%), overall result is Fail
  const isPass = subjects.length > 0 && failedCount === 0 && percentage >= 40;
  const grade = computeGrade(percentage, failedCount === 0);

  return {
    student,
    subjectMarks,
    totalObtained,
    totalMax,
    percentage,
    isPass,
    grade,
    failedCount,
  };
}
