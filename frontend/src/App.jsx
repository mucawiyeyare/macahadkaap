import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import StudentsPage from './pages/StudentsPage';
import TeachersPage from './pages/TeachersPage';
import AcademicsPage from './pages/AcademicsPage';
import ExamsPage from './pages/ExamsPage';
import RankingPage from './pages/RankingPage';
import AttendancePage from './pages/AttendancePage';
import ReceiptsPage from './pages/finance/ReceiptsPage';
import FeeSettingsPage from './pages/finance/FeeSettingsPage';
import DiscountsPage from './pages/finance/DiscountsPage';
import ExpensesPage from './pages/finance/ExpensesPage';
import PayrollPage from './pages/finance/PayrollPage';
import FinanceReportsPage from './pages/finance/FinanceReportsPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import UsersPage from './pages/UsersPage';
import SettingsPage from './pages/SettingsPage';
import TeacherClassesPage from './pages/TeacherClassesPage';
import TeacherExamsPage from './pages/TeacherExamsPage';
import TeacherResultsPage from './pages/TeacherResultsPage';
import StudentResultsPage from './pages/StudentResultsPage';
import StudentAttendancePage from './pages/StudentAttendancePage';
import StudentPaymentsPage from './pages/StudentPaymentsPage';
import ReportCardPage from './pages/ReportCardPage';
import ProfilePage from './pages/ProfilePage';
import CertificatesPage from './pages/CertificatesPage';
import CertificatePage from './pages/CertificatePage';
import ResultEntryPage from './pages/ResultEntryPage';
import InstitutesPage from './pages/InstitutesPage';

// Accountants have no academic dashboard; they land on the finance report.
function Home() {
  const { user } = useAuth();
  return user?.role === 'accountant' ? <Navigate to="/expenses/reports" replace /> : <DashboardPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3800,
            style: {
              borderRadius: '12px',
              background: '#0f172a',
              color: '#fff',
              fontSize: '13px',
            },
          }}
        />
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Home />} />

            {/* Platform owner */}
            <Route
              path="/institutes"
              element={
                <ProtectedRoute roles={['super_admin']}>
                  <InstitutesPage />
                </ProtectedRoute>
              }
            />

            {/* Admin-only Modules */}
            <Route
              path="/students"
              element={
                <ProtectedRoute roles={['admin']}>
                  <StudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teachers"
              element={
                <ProtectedRoute roles={['admin']}>
                  <TeachersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/academics"
              element={
                <ProtectedRoute roles={['admin']}>
                  <AcademicsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/results/view"
              element={
                <ProtectedRoute roles={['admin']}>
                  <RankingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/certificates"
              element={
                <ProtectedRoute roles={['admin']}>
                  <CertificatesPage />
                </ProtectedRoute>
              }
            />
            {/* Finance: admin, accountant, or the finance permission */}
            <Route
              path="/finance/receipts"
              element={
                <ProtectedRoute finance>
                  <ReceiptsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/finance/settings"
              element={
                <ProtectedRoute finance>
                  <FeeSettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/finance/discounts"
              element={
                <ProtectedRoute finance>
                  <DiscountsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/expenses"
              element={
                <ProtectedRoute finance>
                  <ExpensesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/expenses/payroll"
              element={
                <ProtectedRoute finance>
                  <PayrollPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/expenses/reports"
              element={
                <ProtectedRoute finance>
                  <FinanceReportsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/payments" element={<Navigate to="/finance/receipts" replace />} />
            <Route
              path="/users"
              element={
                <ProtectedRoute roles={['admin']}>
                  <UsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute roles={['admin']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Admin & Teacher Shared Modules */}
            <Route
              path="/exams"
              element={
                <ProtectedRoute roles={['admin', 'teacher']}>
                  <ExamsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/attendance"
              element={
                <ProtectedRoute roles={['admin', 'teacher']}>
                  <AttendancePage />
                </ProtectedRoute>
              }
            />

            {['first', 'second'].map((card) => (
              <Route
                key={card}
                path={`/results/${card}`}
                element={
                  <ProtectedRoute roles={['admin', 'teacher']}>
                    <ResultEntryPage key={card} card={card} />
                  </ProtectedRoute>
                }
              />
            ))}

            {/* Teacher Portal */}
            <Route
              path="/teacher/exams"
              element={
                <ProtectedRoute roles={['teacher']}>
                  <TeacherExamsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/results"
              element={
                <ProtectedRoute roles={['teacher']}>
                  <TeacherResultsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/teacher/exams-results" element={<Navigate to="/teacher/results" replace />} />
            <Route
              path="/my-classes"
              element={
                <ProtectedRoute roles={['teacher']}>
                  <TeacherClassesPage />
                </ProtectedRoute>
              }
            />

            {/* Student Portal */}
            <Route
              path="/my-results"
              element={
                <ProtectedRoute roles={['student']}>
                  <StudentResultsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-attendance"
              element={
                <ProtectedRoute roles={['student']}>
                  <StudentAttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-payments"
              element={
                <ProtectedRoute roles={['student']}>
                  <StudentPaymentsPage />
                </ProtectedRoute>
              }
            />

            {/* Shared Report Card, Graduation Certificate, Announcements & Profile */}
            <Route path="/report-card" element={<ReportCardPage />} />
            <Route path="/report-card/:studentId" element={<ReportCardPage />} />
            <Route path="/certificate" element={<CertificatePage />} />
            <Route path="/certificate/:studentId" element={<CertificatePage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
