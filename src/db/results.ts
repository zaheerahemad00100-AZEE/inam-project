import { asc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { marks, students, subjects } from './schema.ts';

export interface StudentInput {
  rollNo: string;
  name: string;
  division: string;
  semester: string;
}

export interface SubjectInput {
  name: string;
  maxMarks: number;
  passingMarks: number;
}

function computeGrade(percentage: number, allSubjectsPassed: boolean) {
  if (!allSubjectsPassed || percentage < 40) {
    return 'Fail' as const;
  }
  if (percentage >= 75) return 'Distinction' as const;
  if (percentage >= 60) return 'First Class' as const;
  if (percentage >= 50) return 'Second Class' as const;
  return 'Pass' as const;
}

// Fetch sample roll numbers for quick lookup on public home page
export async function getSampleRolls(): Promise<string[]> {
  try {
    const rows = await db
      .select({ rollNo: students.rollNo })
      .from(students)
      .orderBy(asc(students.id))
      .limit(8);
    return rows.map((r) => r.rollNo);
  } catch (error) {
    console.error('Failed to fetch sample roll numbers:', error);
    throw new Error('Unable to load sample roll numbers.', { cause: error });
  }
}

// Lookup a single student's marksheet by roll number (public)
export async function getPublicResultByRollNo(rollNo: string) {
  try {
    const cleanedRoll = rollNo.trim().toLowerCase();
    const matchedStudents = await db
      .select()
      .from(students)
      .where(eq(sql`lower(${students.rollNo})`, cleanedRoll))
      .limit(1);

    const student = matchedStudents[0];
    if (!student) {
      return null;
    }

    const allSubjects = await db
      .select()
      .from(subjects)
      .orderBy(asc(subjects.id));

    const studentMarkRows = await db
      .select()
      .from(marks)
      .where(eq(marks.studentId, student.id));

    const marksBySubject = new Map<number, number>();
    for (const row of studentMarkRows) {
      marksBySubject.set(row.subjectId, row.obtained);
    }

    const subjectMarks = allSubjects.map((subject) => {
      const obtained = marksBySubject.get(subject.id) ?? 0;
      return {
        subject: {
          id: String(subject.id),
          name: subject.name,
          maxMarks: subject.maxMarks,
          passingMarks: subject.passingMarks,
        },
        obtained,
        isPass: obtained >= subject.passingMarks,
      };
    });

    const totalObtained = subjectMarks.reduce((sum, item) => sum + item.obtained, 0);
    const totalMax = allSubjects.reduce((sum, sub) => sum + sub.maxMarks, 0);
    const percentage =
      totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
    const failedCount = subjectMarks.filter((item) => !item.isPass).length;
    const isPass = allSubjects.length > 0 && failedCount === 0 && percentage >= 40;
    const grade = computeGrade(percentage, failedCount === 0);

    return {
      student: {
        id: String(student.id),
        rollNo: student.rollNo,
        name: student.name,
        division: student.division,
        semester: student.semester,
      },
      subjectMarks,
      totalObtained,
      totalMax,
      percentage,
      isPass,
      grade,
      failedCount,
    };
  } catch (error) {
    console.error('Failed to look up result by roll number:', error);
    throw new Error('Failed to fetch student result.', { cause: error });
  }
}

// Fetch all students, subjects, and marks for the Admin Portal
export async function getAdminOverview() {
  try {
    const [studentRows, subjectRows, markRows] = await Promise.all([
      db.select().from(students).orderBy(asc(students.id)),
      db.select().from(subjects).orderBy(asc(subjects.id)),
      db.select().from(marks),
    ]);

    const marksStore: Record<string, Record<string, number>> = {};
    for (const row of markRows) {
      const stuKey = String(row.studentId);
      const subKey = String(row.subjectId);
      if (!marksStore[stuKey]) {
        marksStore[stuKey] = {};
      }
      marksStore[stuKey][subKey] = row.obtained;
    }

    return {
      students: studentRows.map((s) => ({
        id: String(s.id),
        rollNo: s.rollNo,
        name: s.name,
        division: s.division,
        semester: s.semester,
      })),
      subjects: subjectRows.map((sub) => ({
        id: String(sub.id),
        name: sub.name,
        maxMarks: sub.maxMarks,
        passingMarks: sub.passingMarks,
      })),
      marks: marksStore,
    };
  } catch (error) {
    console.error('Failed to load admin overview:', error);
    throw new Error('Failed to load database records.', { cause: error });
  }
}

// Student CRUD
export async function createStudent(input: StudentInput) {
  try {
    const existing = await db
      .select({ id: students.id, name: students.name })
      .from(students)
      .where(eq(sql`lower(${students.rollNo})`, input.rollNo.trim().toLowerCase()))
      .limit(1);

    if (existing.length > 0) {
      return { conflict: `Roll number "${input.rollNo.trim()}" is already assigned to ${existing[0].name}.` };
    }

    const inserted = await db
      .insert(students)
      .values({
        rollNo: input.rollNo.trim().toUpperCase(),
        name: input.name.trim(),
        division: input.division.trim(),
        semester: input.semester.trim(),
      })
      .returning();

    const s = inserted[0];
    return {
      student: {
        id: String(s.id),
        rollNo: s.rollNo,
        name: s.name,
        division: s.division,
        semester: s.semester,
      },
    };
  } catch (error) {
    console.error('Failed to create student:', error);
    throw new Error('Failed to add student.', { cause: error });
  }
}

export async function updateStudent(id: number, input: StudentInput) {
  try {
    const duplicate = await db
      .select({ id: students.id, name: students.name })
      .from(students)
      .where(eq(sql`lower(${students.rollNo})`, input.rollNo.trim().toLowerCase()))
      .limit(1);

    if (duplicate.length > 0 && duplicate[0].id !== id) {
      return { conflict: `Roll number "${input.rollNo.trim()}" is already assigned to ${duplicate[0].name}.` };
    }

    const updated = await db
      .update(students)
      .set({
        rollNo: input.rollNo.trim().toUpperCase(),
        name: input.name.trim(),
        division: input.division.trim(),
        semester: input.semester.trim(),
      })
      .where(eq(students.id, id))
      .returning();

    if (updated.length === 0) {
      return { notFound: true };
    }

    const s = updated[0];
    return {
      student: {
        id: String(s.id),
        rollNo: s.rollNo,
        name: s.name,
        division: s.division,
        semester: s.semester,
      },
    };
  } catch (error) {
    console.error('Failed to update student:', error);
    throw new Error('Failed to update student.', { cause: error });
  }
}

export async function deleteStudent(id: number) {
  try {
    await db.delete(students).where(eq(students.id, id));
  } catch (error) {
    console.error('Failed to delete student:', error);
    throw new Error('Failed to delete student.', { cause: error });
  }
}

// Subject CRUD
export async function createSubject(input: SubjectInput) {
  try {
    const existing = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(sql`lower(${subjects.name})`, input.name.trim().toLowerCase()))
      .limit(1);

    if (existing.length > 0) {
      return { conflict: `Subject "${input.name.trim()}" already exists.` };
    }

    const inserted = await db
      .insert(subjects)
      .values({
        name: input.name.trim(),
        maxMarks: input.maxMarks,
        passingMarks: input.passingMarks,
      })
      .returning();

    const sub = inserted[0];
    return {
      subject: {
        id: String(sub.id),
        name: sub.name,
        maxMarks: sub.maxMarks,
        passingMarks: sub.passingMarks,
      },
    };
  } catch (error) {
    console.error('Failed to create subject:', error);
    throw new Error('Failed to add subject.', { cause: error });
  }
}

export async function updateSubject(id: number, input: SubjectInput) {
  try {
    const duplicate = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(sql`lower(${subjects.name})`, input.name.trim().toLowerCase()))
      .limit(1);

    if (duplicate.length > 0 && duplicate[0].id !== id) {
      return { conflict: `Subject "${input.name.trim()}" already exists.` };
    }

    const updated = await db
      .update(subjects)
      .set({
        name: input.name.trim(),
        maxMarks: input.maxMarks,
        passingMarks: input.passingMarks,
      })
      .where(eq(subjects.id, id))
      .returning();

    if (updated.length === 0) {
      return { notFound: true };
    }

    const sub = updated[0];
    return {
      subject: {
        id: String(sub.id),
        name: sub.name,
        maxMarks: sub.maxMarks,
        passingMarks: sub.passingMarks,
      },
    };
  } catch (error) {
    console.error('Failed to update subject:', error);
    throw new Error('Failed to update subject.', { cause: error });
  }
}

export async function deleteSubject(id: number) {
  try {
    await db.delete(subjects).where(eq(subjects.id, id));
  } catch (error) {
    console.error('Failed to delete subject:', error);
    throw new Error('Failed to delete subject.', { cause: error });
  }
}

// Upsert marks for a student across subjects
export async function upsertStudentMarks(
  studentId: number,
  studentMarks: Record<string, number>
) {
  try {
    const studentRows = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);

    if (studentRows.length === 0) {
      return { notFound: 'Student not found.' };
    }

    const subjectRows = await db.select().from(subjects);
    const subjectMap = new Map(subjectRows.map((s) => [s.id, s]));

    const entries: { studentId: number; subjectId: number; obtained: number }[] = [];
    for (const [subIdStr, rawVal] of Object.entries(studentMarks)) {
      const subjectId = Number(subIdStr);
      const subject = subjectMap.get(subjectId);
      if (!subject) continue;

      const val = Number(rawVal);
      if (
        rawVal === null ||
        rawVal === undefined ||
        typeof rawVal === 'boolean' ||
        String(rawVal).trim() === '' ||
        !Number.isFinite(val) ||
        val < 0 ||
        val > subject.maxMarks
      ) {
        return {
          validationError: `Marks for ${subject.name} must be between 0 and ${subject.maxMarks}.`,
        };
      }
      entries.push({
        studentId,
        subjectId,
        obtained: Math.round(val),
      });
    }

    await db.transaction(async (tx) => {
      for (const entry of entries) {
        await tx
          .insert(marks)
          .values({
            studentId: entry.studentId,
            subjectId: entry.subjectId,
            obtained: entry.obtained,
          })
          .onConflictDoUpdate({
            target: [marks.studentId, marks.subjectId],
            set: {
              obtained: entry.obtained,
              updatedAt: new Date(),
            },
          });
      }
    });

    return { ok: true };
  } catch (error) {
    console.error('Failed to save marks:', error);
    throw new Error('Failed to save student marks.', { cause: error });
  }
}

export interface BulkStudentRowInput {
  rowNumber: number;
  rollNo: string;
  name: string;
  division: string;
  semester: string;
  marks?: Record<string, number>;
}

// Bulk import validated students and optional subject marks into PostgreSQL
export async function bulkImportStudents(rows: BulkStudentRowInput[]) {
  try {
    const [existingStudents, subjectRows] = await Promise.all([
      db.select({ rollNo: students.rollNo }).from(students),
      db.select().from(subjects),
    ]);

    const existingRolls = new Set(
      existingStudents.map((s) => s.rollNo.trim().toLowerCase())
    );
    const seenBatchRolls = new Set<string>();
    const subjectMap = new Map(subjectRows.map((sub) => [sub.id, sub]));

    const failed: { row: number; rollNo: string; reason: string }[] = [];
    const validToInsert: {
      rowNumber: number;
      rollNo: string;
      name: string;
      division: string;
      semester: string;
      marks?: Record<string, number>;
    }[] = [];

    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      const safeRowNumber =
        row && typeof row.rowNumber === 'number' && Number.isFinite(row.rowNumber)
          ? row.rowNumber
          : idx + 1;
      if (!row || typeof row !== 'object') {
        failed.push({
          row: safeRowNumber,
          rollNo: '—',
          reason: 'Invalid row record.',
        });
        continue;
      }

      const rollNo = typeof row.rollNo === 'string' || typeof row.rollNo === 'number'
        ? String(row.rollNo).trim().toUpperCase()
        : '';
      const name = typeof row.name === 'string' ? row.name.trim() : '';
      const division = typeof row.division === 'string' || typeof row.division === 'number'
        ? String(row.division).trim()
        : '';
      const semester = typeof row.semester === 'string' || typeof row.semester === 'number'
        ? String(row.semester).trim()
        : '';

      if (!rollNo || !name || !division || !semester) {
        failed.push({
          row: safeRowNumber,
          rollNo: rollNo || '—',
          reason: 'Missing required student fields (Roll No, Name, Division, or Semester).',
        });
        continue;
      }

      const lowerRoll = rollNo.toLowerCase();
      if (existingRolls.has(lowerRoll)) {
        failed.push({
          row: safeRowNumber,
          rollNo,
          reason: `Duplicate Roll No "${rollNo}" already exists in database.`,
        });
        continue;
      }

      if (seenBatchRolls.has(lowerRoll)) {
        failed.push({
          row: safeRowNumber,
          rollNo,
          reason: `Duplicate Roll No "${rollNo}" in uploaded batch.`,
        });
        continue;
      }

      let markError = '';
      if (row.marks && typeof row.marks === 'object' && !Array.isArray(row.marks)) {
        for (const [subIdStr, rawVal] of Object.entries(row.marks)) {
          const subject = subjectMap.get(Number(subIdStr));
          if (!subject) continue;
          const val = Number(rawVal);
          if (
            rawVal === null ||
            rawVal === undefined ||
            typeof rawVal === 'boolean' ||
            String(rawVal).trim() === '' ||
            !Number.isFinite(val) ||
            val < 0 ||
            val > subject.maxMarks
          ) {
            markError = `Marks for ${subject.name} must be between 0 and ${subject.maxMarks}.`;
            break;
          }
        }
      }

      if (markError) {
        failed.push({
          row: safeRowNumber,
          rollNo,
          reason: markError,
        });
        continue;
      }

      seenBatchRolls.add(lowerRoll);
      validToInsert.push({
        rowNumber: safeRowNumber,
        rollNo,
        name,
        division,
        semester,
        marks: row.marks,
      });
    }

    const imported: {
      id: string;
      rollNo: string;
      name: string;
      division: string;
      semester: string;
    }[] = [];
    const importedMarks: Record<string, Record<string, number>> = {};

    await db.transaction(async (tx) => {
      for (const item of validToInsert) {
        const inserted = await tx
          .insert(students)
          .values({
            rollNo: item.rollNo,
            name: item.name,
            division: item.division,
            semester: item.semester,
          })
          .returning();

        const stu = inserted[0];
        const stuIdStr = String(stu.id);
        imported.push({
          id: stuIdStr,
          rollNo: stu.rollNo,
          name: stu.name,
          division: stu.division,
          semester: stu.semester,
        });

        if (item.marks && Object.keys(item.marks).length > 0) {
          const studentMarkMap: Record<string, number> = {};
          for (const [subIdStr, val] of Object.entries(item.marks)) {
            const subjectId = Number(subIdStr);
            if (!subjectMap.has(subjectId)) continue;
            const rounded = Math.round(Number(val));
            await tx
              .insert(marks)
              .values({
                studentId: stu.id,
                subjectId,
                obtained: rounded,
              })
              .onConflictDoUpdate({
                target: [marks.studentId, marks.subjectId],
                set: {
                  obtained: rounded,
                  updatedAt: new Date(),
                },
              });
            studentMarkMap[subIdStr] = rounded;
          }
          if (Object.keys(studentMarkMap).length > 0) {
            importedMarks[stuIdStr] = studentMarkMap;
          }
        }
      }
    });

    return {
      imported,
      importedMarks,
      failed,
      summary: {
        total: rows.length,
        succeeded: imported.length,
        failed: failed.length,
      },
    };
  } catch (error) {
    console.error('Failed to bulk import students:', error);
    throw new Error('Failed to import students into database.', { cause: error });
  }
}

