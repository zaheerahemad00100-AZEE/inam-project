import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { AlertCircle, Loader2 } from 'lucide-react';
import { PublicPortal } from './components/PublicPortal';
import { auth } from './lib/firebase';
import {
  AdminSection,
  AppRoute,
  BulkImportResult,
  BulkImportRowInput,
  MarksStore,
  Student,
  Subject,
} from './types';

const AdminLogin = lazy(() =>
  import('./components/AdminLogin').then((m) => ({ default: m.AdminLogin }))
);
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const DashboardView = lazy(() =>
  import('./components/admin/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const ManageStudentsView = lazy(() =>
  import('./components/admin/ManageStudentsView').then((m) => ({
    default: m.ManageStudentsView,
  }))
);
const ManageSubjectsView = lazy(() =>
  import('./components/admin/ManageSubjectsView').then((m) => ({
    default: m.ManageSubjectsView,
  }))
);
const MarksEntryView = lazy(() =>
  import('./components/admin/MarksEntryView').then((m) => ({ default: m.MarksEntryView }))
);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [marks, setMarks] = useState<MarksStore>({});
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [adminError, setAdminError] = useState('');

  const [route, setRoute] = useState<AppRoute>('public');
  const [adminSection, setAdminSection] = useState<AdminSection>('dashboard');

  // Track Firebase authentication state in memory
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Helper to get fresh Firebase ID token for authenticated API calls
  const getAuthHeaders = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Authentication required. Please sign in again.');
    }
    const token = await currentUser.getIdToken();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  }, []);

  const fetchAdminOverview = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingAdminData(true);
    setAdminError('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/overview', { headers });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load admin data.');
      }
      setStudents(data.students || []);
      setSubjects(data.subjects || []);
      setMarks(data.marks || {});
    } catch (err: unknown) {
      setAdminError(
        err instanceof Error ? err.message : 'Unable to load records.'
      );
    } finally {
      setLoadingAdminData(false);
    }
  }, [getAuthHeaders]);

  // Load admin data whenever admin view is active and user is signed in
  useEffect(() => {
    if (route === 'admin' && user) {
      void fetchAdminOverview();
    }
  }, [route, user, fetchAdminOverview]);

  const handleGoToAdminLogin = () => {
    if (user) {
      setRoute('admin');
    } else {
      setRoute('admin-login');
    }
  };

  const handleAdminLoginSuccess = () => {
    setAdminSection('dashboard');
    setRoute('admin');
  };

  const handleLogout = async () => {
    await signOut(auth);
    setStudents([]);
    setSubjects([]);
    setMarks({});
    setRoute('public');
  };

  // Student CRUD handlers backed by PostgreSQL API
  const handleAddStudent = async (data: Omit<Student, 'id'>) => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/students', {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.error || 'Failed to add student.');
    }
    setStudents((prev) => [...prev, payload as Student]);
  };

  const handleUpdateStudent = async (updated: Student) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/students/${updated.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(updated),
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.error || 'Failed to update student.');
    }
    setStudents((prev) =>
      prev.map((student) => (student.id === updated.id ? (payload as Student) : student))
    );
  };

  const handleDeleteStudent = async (studentId: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/students/${studentId}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload.error || 'Failed to delete student.');
    }
    setStudents((prev) => prev.filter((student) => student.id !== studentId));
    setMarks((prev) => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });
  };

  const handleBulkImportStudents = async (
    rows: BulkImportRowInput[]
  ): Promise<BulkImportResult> => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/students/import', {
      method: 'POST',
      headers,
      body: JSON.stringify({ students: rows }),
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.error || 'Failed to import students.');
    }
    const result = payload as BulkImportResult;
    if (result.imported.length > 0) {
      setStudents((prev) => [...prev, ...result.imported]);
    }
    if (result.importedMarks && Object.keys(result.importedMarks).length > 0) {
      setMarks((prev) => ({
        ...prev,
        ...result.importedMarks,
      }));
    }
    return result;
  };

  // Subject CRUD handlers backed by PostgreSQL API
  const handleAddSubject = async (data: Omit<Subject, 'id'>) => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/subjects', {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.error || 'Failed to add subject.');
    }
    setSubjects((prev) => [...prev, payload as Subject]);
  };

  const handleUpdateSubject = async (updated: Subject) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/subjects/${updated.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(updated),
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.error || 'Failed to update subject.');
    }
    setSubjects((prev) =>
      prev.map((subject) => (subject.id === updated.id ? (payload as Subject) : subject))
    );
  };

  const handleDeleteSubject = async (subjectId: string) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/subjects/${subjectId}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload.error || 'Failed to delete subject.');
    }
    setSubjects((prev) => prev.filter((subject) => subject.id !== subjectId));
    setMarks((prev) => {
      const next: MarksStore = {};
      for (const [studentId, studentMarks] of Object.entries(prev)) {
        const cleaned = { ...studentMarks };
        delete cleaned[subjectId];
        next[studentId] = cleaned;
      }
      return next;
    });
  };

  // Marks Entry save handler backed by PostgreSQL API
  const handleSaveStudentMarks = async (
    studentId: string,
    studentMarks: Record<string, number>
  ) => {
    const normalizedMarks = Object.fromEntries(
      Object.entries(studentMarks).map(([subId, val]) => [subId, Math.round(val)])
    );
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/marks/${studentId}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ marks: normalizedMarks }),
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.error || 'Failed to save marks.');
    }
    setMarks((prev) => ({
      ...prev,
      [studentId]: normalizedMarks,
    }));
  };

  const routeFallback = (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
    </div>
  );

  if (route === 'admin-login') {
    return (
      <Suspense fallback={routeFallback}>
        <AdminLogin
          onLoginSuccess={handleAdminLoginSuccess}
          onBackToPublic={() => setRoute('public')}
        />
      </Suspense>
    );
  }

  if (route === 'admin') {
    if (!authReady) {
      return routeFallback;
    }

    if (!user) {
      return (
        <Suspense fallback={routeFallback}>
          <AdminLogin
            onLoginSuccess={handleAdminLoginSuccess}
            onBackToPublic={() => setRoute('public')}
          />
        </Suspense>
      );
    }

    return (
      <Suspense fallback={routeFallback}>
        <AdminLayout
          activeSection={adminSection}
          onSelectSection={setAdminSection}
          onViewPublicPortal={() => setRoute('public')}
          onLogout={() => void handleLogout()}
        >
        {adminError && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{adminError}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchAdminOverview()}
              className="text-xs font-semibold underline hover:text-red-900"
            >
              Retry
            </button>
          </div>
        )}

        {loadingAdminData ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 shadow-sm">
            <div className="flex items-center gap-2.5 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              <span>Loading student records...</span>
            </div>
          </div>
        ) : (
          <>
            {adminSection === 'dashboard' && (
              <DashboardView
                students={students}
                subjects={subjects}
                marks={marks}
              />
            )}

            {adminSection === 'students' && (
              <ManageStudentsView
                students={students}
                subjects={subjects}
                marks={marks}
                onAddStudent={handleAddStudent}
                onUpdateStudent={handleUpdateStudent}
                onDeleteStudent={handleDeleteStudent}
                onBulkImportStudents={handleBulkImportStudents}
              />
            )}

            {adminSection === 'subjects' && (
              <ManageSubjectsView
                subjects={subjects}
                onAddSubject={handleAddSubject}
                onUpdateSubject={handleUpdateSubject}
                onDeleteSubject={handleDeleteSubject}
              />
            )}

            {adminSection === 'marks' && (
              <MarksEntryView
                students={students}
                subjects={subjects}
                marks={marks}
                onSaveStudentMarks={handleSaveStudentMarks}
              />
            )}
          </>
        )}
        </AdminLayout>
      </Suspense>
    );
  }

  return <PublicPortal onGoToAdminLogin={handleGoToAdminLogin} />;
}
