import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  bulkImportStudents,
  createStudent,
  createSubject,
  deleteStudent,
  deleteSubject,
  getAdminOverview,
  getPublicResultByRollNo,
  getSampleRolls,
  updateStudent,
  updateSubject,
  upsertStudentMarks,
} from './src/db/results.ts';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';

function readTrimmedString(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function readIntegerField(val: unknown): number | null {
  if (
    val === null ||
    val === undefined ||
    typeof val === 'boolean' ||
    String(val).trim() === ''
  ) {
    return null;
  }
  const num = Number(val);
  return Number.isInteger(num) ? num : null;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));

// Public routes for student result lookup (no login required)
app.get('/api/public/sample-rolls', async (_req, res) => {
  try {
    const rolls = await getSampleRolls();
    res.json({ rolls });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Unable to fetch sample roll numbers.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/public/results/:rollNo', async (req, res) => {
  try {
    const rollNo = req.params.rollNo?.trim();
    if (!rollNo) {
      return res.status(400).json({ error: 'Please enter your Roll Number.' });
    }

    const result = await getPublicResultByRollNo(rollNo);
    if (!result) {
      return res.status(404).json({ error: 'Roll number not found' });
    }

    res.json(result);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to fetch result.';
    res.status(500).json({ error: message });
  }
});

// Protected Admin routes (Firebase Auth ID token required)
app.get('/api/admin/overview', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to load admin data.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/admin/students', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rollNo = readTrimmedString(req.body?.rollNo);
    const name = readTrimmedString(req.body?.name);
    const division = readTrimmedString(req.body?.division);
    const semester = readTrimmedString(req.body?.semester);
    if (!rollNo || !name || !division || !semester) {
      return res.status(400).json({ error: 'All student fields are required.' });
    }

    const result = await createStudent({ rollNo, name, division, semester });
    if (result.conflict) {
      return res.status(409).json({ error: result.conflict });
    }

    res.status(201).json(result.student);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to add student.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/admin/students/import', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = req.body?.students;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'No student records provided for import.' });
    }
    if (rows.length > 1000) {
      return res.status(400).json({ error: 'Maximum 1,000 student rows can be imported at once.' });
    }

    const result = await bulkImportStudents(rows);
    res.status(200).json(result);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to import students.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/admin/students/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid student ID.' });
    }

    const rollNo = readTrimmedString(req.body?.rollNo);
    const name = readTrimmedString(req.body?.name);
    const division = readTrimmedString(req.body?.division);
    const semester = readTrimmedString(req.body?.semester);
    if (!rollNo || !name || !division || !semester) {
      return res.status(400).json({ error: 'All student fields are required.' });
    }

    const result = await updateStudent(id, { rollNo, name, division, semester });
    if (result.conflict) {
      return res.status(409).json({ error: result.conflict });
    }
    if (result.notFound) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    res.json(result.student);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to update student.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/students/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid student ID.' });
    }

    await deleteStudent(id);
    res.status(204).send();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to delete student.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/admin/subjects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const name = readTrimmedString(req.body?.name);
    const max = readIntegerField(req.body?.maxMarks);
    const pass = readIntegerField(req.body?.passingMarks);

    if (!name) {
      return res.status(400).json({ error: 'Subject name is required.' });
    }
    if (max === null || max <= 0) {
      return res.status(400).json({ error: 'Max marks must be a whole number greater than 0.' });
    }
    if (pass === null || pass < 0 || pass > max) {
      return res
        .status(400)
        .json({ error: `Passing marks must be a whole number between 0 and ${max}.` });
    }

    const result = await createSubject({
      name,
      maxMarks: max,
      passingMarks: pass,
    });
    if (result.conflict) {
      return res.status(409).json({ error: result.conflict });
    }

    res.status(201).json(result.subject);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to add subject.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/admin/subjects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid subject ID.' });
    }

    const name = readTrimmedString(req.body?.name);
    const max = readIntegerField(req.body?.maxMarks);
    const pass = readIntegerField(req.body?.passingMarks);

    if (!name) {
      return res.status(400).json({ error: 'Subject name is required.' });
    }
    if (max === null || max <= 0) {
      return res.status(400).json({ error: 'Max marks must be a whole number greater than 0.' });
    }
    if (pass === null || pass < 0 || pass > max) {
      return res
        .status(400)
        .json({ error: `Passing marks must be a whole number between 0 and ${max}.` });
    }

    const result = await updateSubject(id, {
      name,
      maxMarks: max,
      passingMarks: pass,
    });
    if (result.conflict) {
      return res.status(409).json({ error: result.conflict });
    }
    if (result.notFound) {
      return res.status(404).json({ error: 'Subject not found.' });
    }

    res.json(result.subject);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to update subject.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/subjects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid subject ID.' });
    }

    await deleteSubject(id);
    res.status(204).send();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to delete subject.';
    res.status(500).json({ error: message });
  }
});

app.put('/api/admin/marks/:studentId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const studentId = Number(req.params.studentId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'Invalid student ID.' });
    }

    const studentMarks = req.body?.marks;
    if (!studentMarks || typeof studentMarks !== 'object' || Array.isArray(studentMarks)) {
      return res.status(400).json({ error: 'Marks payload is required.' });
    }

    const result = await upsertStudentMarks(studentId, studentMarks);
    if (result.notFound) {
      return res.status(404).json({ error: result.notFound });
    }
    if (result.validationError) {
      return res.status(400).json({ error: result.validationError });
    }

    res.json({ ok: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to save marks.';
    res.status(500).json({ error: message });
  }
});

// Return JSON 404 for unmatched API endpoints
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
