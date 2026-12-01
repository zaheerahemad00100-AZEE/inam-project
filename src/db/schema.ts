import { relations } from 'drizzle-orm';
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// Authenticated admin users linked by Firebase Auth UID
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// TY Computer Science students
export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  rollNo: text('roll_no').notNull().unique(),
  name: text('name').notNull(),
  division: text('division').notNull(),
  semester: text('semester').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Subjects configured for TYCS
export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  maxMarks: integer('max_marks').notNull().default(100),
  passingMarks: integer('passing_marks').notNull().default(40),
  createdAt: timestamp('created_at').defaultNow(),
});

// Marks obtained by each student per subject
export const marks = pgTable(
  'marks',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    subjectId: integer('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'cascade' }),
    obtained: integer('obtained').notNull(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (table) => [
    uniqueIndex('marks_student_subject_idx').on(
      table.studentId,
      table.subjectId
    ),
  ]
);

export const studentsRelations = relations(students, ({ many }) => ({
  marks: many(marks),
}));

export const subjectsRelations = relations(subjects, ({ many }) => ({
  marks: many(marks),
}));

export const marksRelations = relations(marks, ({ one }) => ({
  student: one(students, {
    fields: [marks.studentId],
    references: [students.id],
  }),
  subject: one(subjects, {
    fields: [marks.subjectId],
    references: [subjects.id],
  }),
}));
