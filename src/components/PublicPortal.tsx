import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  FileCheck2,
  GraduationCap,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { StudentResult } from '../types';
import { MarksheetView } from './MarksheetView';

interface PublicPortalProps {
  onGoToAdminLogin: () => void;
}

const COLLEGE_NAME = "Nanded Education Society's Science College, Nanded";
const SYSTEM_NAME = 'Student Result Management System';
const CAMPUS_IMAGE_PATH = '/src/assets/images/college_campus_hero_1796147381042.jpg';

const GRADING_SCALE = [
  { range: '75% & Above', title: 'Distinction', note: 'Cleared all subjects' },
  { range: '60% – 74%', title: 'First Class', note: 'Cleared all subjects' },
  { range: '50% – 59%', title: 'Second Class', note: 'Cleared all subjects' },
  { range: '40% – 49%', title: 'Pass Class', note: 'Minimum passing threshold' },
  { range: 'Below 40%', title: 'Fail', note: 'Or fail in any single subject' },
];

// Public Front Page ("Check Result") and Marksheet View backed by PostgreSQL API
export function PublicPortal({ onGoToAdminLogin }: PublicPortalProps) {
  const [rollInput, setRollInput] = useState('');
  const [sampleRolls, setSampleRolls] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeResult, setActiveResult] = useState<StudentResult | null>(null);
  const [campusImageError, setCampusImageError] = useState(false);
  const rollInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/public/sample-rolls')
      .then((res) => (res.ok ? res.json() : { rolls: [] }))
      .then((data) => {
        if (active && Array.isArray(data.rolls)) {
          setSampleRolls(data.rolls);
        }
      })
      .catch(() => {
        // Non-critical helper list; fail silently
      });
    return () => {
      active = false;
    };
  }, []);

  const lookupRoll = async (rollNo: string) => {
    const cleaned = rollNo.trim();
    if (!cleaned) {
      setErrorMessage('Please enter your Roll Number.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    try {
      const res = await fetch(
        `/api/public/results/${encodeURIComponent(cleaned)}`
      );
      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || 'Roll number not found');
        setActiveResult(null);
        return;
      }

      setActiveResult(data as StudentResult);
    } catch {
      setErrorMessage('Unable to look up result right now. Please try again.');
      setActiveResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckResult = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupRoll(rollInput);
  };

  const handleQuickLookup = (rollNo: string) => {
    setRollInput(rollNo);
    void lookupRoll(rollNo);
  };

  const handleReset = () => {
    setActiveResult(null);
    setRollInput('');
    setErrorMessage('');
  };

  const handleFocusStudentLookup = () => {
    const target = document.getElementById('check-result');
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      rollInputRef.current?.focus();
    }, 220);
  };

  const quickSamples =
    sampleRolls.length > 4
      ? [
          ...sampleRolls.slice(0, 4),
          sampleRolls[7] || sampleRolls[sampleRolls.length - 1],
        ]
      : sampleRolls;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar (hidden when printing) */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              if (activeResult) {
                e.preventDefault();
                handleReset();
              }
            }}
            className="flex min-w-0 items-center gap-2.5 text-slate-900"
          >
            <GraduationCap className="h-6 w-6 shrink-0 text-blue-900" />
            <span className="truncate text-sm font-bold tracking-tight sm:text-base">
              {COLLEGE_NAME}
            </span>
          </a>

          {!activeResult && (
            <nav
              aria-label="Primary Navigation"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              <a
                href="#check-result"
                className="transition-colors hover:text-blue-900 hover:underline whitespace-nowrap shrink-0"
              >
                Check Result
              </a>
              <a
                href="#portal-access"
                className="transition-colors hover:text-blue-900 hover:underline whitespace-nowrap shrink-0"
              >
                Portal Access
              </a>
              <a
                href="#grading-scheme"
                className="transition-colors hover:text-blue-900 hover:underline whitespace-nowrap shrink-0"
              >
                Grading Scale
              </a>
            </nav>
          )}

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onGoToAdminLogin}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 sm:text-sm"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Admin Login</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 print:p-0">
        {!activeResult ? (
          <div className="space-y-14 pb-16">
            {/* Hero & Welcome Section */}
            <section className="border-b border-slate-200 bg-white">
              <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
                <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
                  {/* Left Column: College Identity, Welcome & Campus Visual */}
                  <div className="flex flex-col justify-between gap-6 lg:col-span-7">
                    <div className="space-y-4">
                      <p className="text-xs font-medium tracking-wide text-amber-800">
                        {SYSTEM_NAME} · Department of Computer Science
                      </p>

                      <h1
                        style={{ textWrap: 'balance' }}
                        className="font-serif text-3xl font-bold leading-[1.15] tracking-tight text-slate-900 sm:text-4xl lg:text-[2.65rem]"
                      >
                        {COLLEGE_NAME}
                      </h1>

                      <p className="max-w-2xl text-base leading-relaxed text-slate-600">
                        Welcome to the official examination and academic result portal for Third Year B.Sc. Computer Science (TYCS). Students can retrieve verified semester marksheets, review subject-wise performance, and download printable A4 scorecards instantly.
                      </p>
                    </div>

                    {/* Framed Campus Architectural Showcase with Fallback */}
                    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-blue-950">
                      {!campusImageError ? (
                        <img
                          src={CAMPUS_IMAGE_PATH}
                          alt="Campus of Nanded Education Society's Science College, Nanded"
                          referrerPolicy="no-referrer"
                          onError={() => setCampusImageError(true)}
                          className="h-52 w-full object-cover object-center sm:h-64"
                        />
                      ) : (
                        <div className="flex h-52 w-full flex-col items-center justify-center bg-gradient-to-br from-blue-950 via-blue-900 to-slate-900 px-6 text-center text-white sm:h-64">
                          <GraduationCap className="h-10 w-10 text-amber-300" />
                          <p className="mt-3 font-serif text-lg font-semibold">
                            {COLLEGE_NAME}
                          </p>
                          <p className="mt-1 text-xs text-blue-100">
                            {SYSTEM_NAME}
                          </p>
                        </div>
                      )}

                      <div className="bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent px-5 py-4 text-white sm:absolute sm:inset-x-0 sm:bottom-0">
                        <p className="text-xs font-medium text-amber-300">
                          Academic Examination Cell · Nanded
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-white">
                          Official Student Result Lookup &amp; Marksheet Verification
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Primary Student Result Lookup Card */}
                  <div
                    id="check-result"
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-5"
                  >
                    <div className="bg-blue-900 px-6 py-5 text-white sm:px-7">
                      <p className="text-xs font-medium text-blue-200">
                        Student Portal · Direct Roll Number Access
                      </p>
                      <h2 className="mt-1 text-xl font-bold tracking-tight">
                        Check Semester Result
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-blue-100">
                        Enter your assigned university roll number below to view your statement of marks.
                      </p>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                      <form onSubmit={handleCheckResult} className="space-y-4">
                        <div>
                          <label
                            htmlFor="rollNo"
                            className="block text-sm font-semibold text-slate-800"
                          >
                            University Roll Number
                          </label>
                          <div className="relative mt-2">
                            <input
                              ref={rollInputRef}
                              id="rollNo"
                              type="text"
                              value={rollInput}
                              onChange={(e) => {
                                setRollInput(e.target.value);
                                if (errorMessage) setErrorMessage('');
                              }}
                              placeholder="e.g. TYCS01"
                              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                            />
                          </div>
                        </div>

                        {errorMessage && (
                          <div
                            role="alert"
                            className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                          >
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>{errorMessage}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={loading}
                          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900"
                        >
                          {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Search className="h-4 w-4" />
                          )}
                          <span>{loading ? 'Checking Result...' : 'Check Result'}</span>
                        </button>
                      </form>

                      <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
                        {quickSamples.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-slate-500">
                              Quick sample roll numbers:
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                              {quickSamples.map((roll, idx) => (
                                <React.Fragment key={roll}>
                                  {idx > 0 && (
                                    <span className="text-slate-300" aria-hidden="true">
                                      ·
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleQuickLookup(roll)}
                                    className="py-1 font-mono font-semibold text-blue-900 hover:underline"
                                  >
                                    {roll}
                                  </button>
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
                          <span>Faculty or Examination Admin?</span>
                          <button
                            type="button"
                            onClick={onGoToAdminLogin}
                            className="inline-flex items-center gap-1 font-semibold text-blue-900 hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Go to Admin Login</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Dual Portal Access Section (Student & Admin Options Clearly Visible) */}
            <section id="portal-access" className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-medium text-amber-800">
                    Portal Access
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-bold tracking-tight text-slate-900">
                    Choose Your Portal
                  </h2>
                </div>
                <p className="text-sm text-slate-600">
                  Dedicated access for students viewing results and faculty managing records.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {/* Student Portal Card */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                  <div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-900">
                        <FileCheck2 className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          No Password Required
                        </p>
                        <h3 className="text-lg font-bold text-slate-900">
                          Student Result Access
                        </h3>
                      </div>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-slate-600">
                      View your official TYCS marksheet with subject-wise scores, total percentage, grade classification, and Pass/Fail status. Print directly or download a formatted A4 PDF copy.
                    </p>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-5">
                    <button
                      type="button"
                      onClick={handleFocusStudentLookup}
                      className="inline-flex items-center gap-2 rounded-lg border border-blue-900 bg-white px-4 py-2.5 text-sm font-semibold text-blue-900 transition-colors hover:bg-blue-50 whitespace-nowrap shrink-0"
                    >
                      <Search className="h-4 w-4" />
                      <span>Lookup by Roll Number</span>
                    </button>
                  </div>
                </div>

                {/* Admin Portal Card */}
                <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                  <div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-800">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Authorized Faculty &amp; Staff
                        </p>
                        <h3 className="text-lg font-bold text-slate-900">
                          Admin Portal Login
                        </h3>
                      </div>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-slate-600">
                      Sign in securely with your Google account to manage student profiles, configure examination subjects, enter marks, import students via Excel/CSV, and export complete result sheets.
                    </p>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-5">
                    <button
                      type="button"
                      onClick={onGoToAdminLogin}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                    >
                      <Lock className="h-4 w-4" />
                      <span>Admin Login</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Grading & Evaluation Guidelines */}
            <section id="grading-scheme" className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-2 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="h-5 w-5 text-blue-900" />
                    <h2 className="font-serif text-xl font-bold text-slate-900">
                      Official Grading &amp; Passing Criteria
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500">
                    Passing every subject individually is mandatory for an overall Pass result.
                  </p>
                </div>

                <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
                  {GRADING_SCALE.map((item) => (
                    <div key={item.title} className="p-5">
                      <div className="font-mono text-sm font-semibold text-blue-900 tabular-nums">
                        {item.range}
                      </div>
                      <div className="mt-1 text-base font-bold text-slate-900">
                        {item.title}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{item.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        ) : (
          <div className="px-4 py-10 sm:px-6 sm:py-14 print:p-0">
            <MarksheetView
              result={activeResult}
              backLabel="Check Another Result"
              onBack={handleReset}
            />
          </div>
        )}
      </main>

      {/* Quiet Institutional Footer */}
      {!activeResult && (
        <footer className="no-print border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
            <div>
              <span className="font-semibold text-slate-800">{COLLEGE_NAME}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{SYSTEM_NAME}</span>
            </div>

            <div className="flex items-center gap-5">
              <a
                href="#check-result"
                className="font-medium text-slate-600 hover:text-blue-900 hover:underline whitespace-nowrap"
              >
                Check Result
              </a>
              <button
                type="button"
                onClick={onGoToAdminLogin}
                className="font-medium text-blue-900 hover:underline whitespace-nowrap"
              >
                Admin Login
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
