import { Suspense, lazy } from 'react';
import type { ComponentType, ReactElement, ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from '../components/layout/MainLayout';
import { LoadingState } from '../components/common/ui';
import { hasPermission } from '../config/permissions';
import { NAVIGATION_BY_ROLE, getNavigationForRole } from '../config/navigation';
import { ROLE_META, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import Home from '../pages/Home';
import Login from '../pages/Login';
import AdminRegister from '../pages/AdminRegister';
import NotFound from '../pages/NotFound';
import type { Role } from '../types/auth';

// Pages are code-split so each role only downloads what it uses.
const page = (loader: () => Promise<{ default: ComponentType }>) => lazy(loader);
const Dashboard = page(() => import('../pages/Dashboard'));
const Learners = page(() => import('../pages/Learners'));
const LearnerRegister = page(() => import('../pages/LearnerRegister'));
const LearnerAssignment = page(() => import('../pages/LearnerAssignment'));
const Instructors = page(() => import('../pages/Instructors'));
const Courses = page(() => import('../pages/Courses'));
const Bookings = page(() => import('../pages/Bookings'));
const LeaveManagement = page(() => import('../pages/LeaveManagement'));
const FleetOverview = page(() => import('../pages/fleet/FleetOverview'));
const FleetMaintenance = page(() => import('../pages/fleet/FleetMaintenance'));
const FleetDocuments = page(() => import('../pages/fleet/FleetDocuments'));
const Payments = page(() => import('../pages/Payments'));
const Intelligence = page(() => import('../pages/Intelligence'));
const Settings = page(() => import('../pages/Settings'));
const Help = page(() => import('../pages/Help'));
const InstructorBookings = page(() => import('../pages/instructor/InstructorBookings'));
const InstructorLearners = page(() => import('../pages/instructor/InstructorLearners'));
const InstructorLessonRecords = page(() => import('../pages/instructor/InstructorLessonRecords'));
const InstructorPerformance = page(() => import('../pages/instructor/InstructorPerformance'));
const InstructorProfile = page(() => import('../pages/instructor/InstructorProfile'));
const LearnerBookings = page(() => import('../pages/learner/LearnerBookings'));
const LearnerCourses = page(() => import('../pages/learner/LearnerCourses'));
const LearnerLicences = page(() => import('../pages/learner/LearnerLicences'));
const LearnerPayments = page(() => import('../pages/learner/LearnerPayments'));
const LearnerProfile = page(() => import('../pages/learner/LearnerProfile'));
const LearnerProgress = page(() => import('../pages/learner/LearnerProgress'));

const ALL_MODULE_PATHS: string[] = Array.from(
  new Set(
    Object.values(NAVIGATION_BY_ROLE)
      .flat()
      .flatMap((item) => (item.children ? [item.path, ...item.children.map((c) => c.path)] : [item.path]))
  )
);

const OFFICE_PAGES: Record<string, ComponentType> = {
  '/learners': Learners,
  '/learner-assignment': LearnerAssignment,
  '/instructors': Instructors,
  '/courses': Courses,
  '/bookings': Bookings,
  '/leave-management': LeaveManagement,
  '/my-leave-requests': LeaveManagement,
  '/fleet/overview': FleetOverview,
  '/fleet/maintenance': FleetMaintenance,
  '/fleet/documents': FleetDocuments,
  '/payments': Payments,
  '/intelligence': Intelligence,
  '/settings': Settings,
};

const INSTRUCTOR_PAGES: Record<string, ComponentType> = {
  '/my-bookings': InstructorBookings,
  '/my-learners': InstructorLearners,
  '/lesson-records': InstructorLessonRecords,
  '/my-performance': InstructorPerformance,
  '/leave-management': LeaveManagement,
  '/my-profile': InstructorProfile,
};

const LEARNER_PAGES: Record<string, ComponentType> = {
  '/my-courses': LearnerCourses,
  '/my-bookings': LearnerBookings,
  '/my-progress': LearnerProgress,
  '/payments': LearnerPayments,
  '/licence-details': LearnerLicences,
  '/my-absence-requests': LeaveManagement,
  '/my-profile': LearnerProfile,
};

function renderPageForPath(path: string, role?: Role): ReactElement {
  if (path === '/dashboard') return <Dashboard />;
  if (path === '/help') return <Help />;
  const map =
    role === ROLES.ADMIN || role === ROLES.STAFF
      ? OFFICE_PAGES
      : role === ROLES.INSTRUCTOR
        ? INSTRUCTOR_PAGES
        : role === ROLES.LEARNER
          ? LEARNER_PAGES
          : {};
  const Page = map[path];
  return Page ? <Page /> : <NotFound />;
}

function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF7E6]">
      <LoadingState label="Loading FirstGear…" />
    </div>
  );
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, initializing } = useAuth();
  if (initializing) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, user, initializing } = useAuth();
  if (initializing) return <FullPageLoader />;
  if (isAuthenticated && user) return <Navigate to={ROLE_META[user.role]?.defaultPath || '/dashboard'} replace />;
  return <>{children}</>;
}

export default function AppRoutes() {
  const { user } = useAuth();
  // Frontend route protection mirrors the backend role checks for a clean UX;
  // the API enforces the same rules independently.
  const allowedPaths = new Set(
    getNavigationForRole(user?.role).flatMap((item) => (item.children ? [item.path, ...item.children.map((c) => c.path)] : [item.path]))
  );
  const landingPath = (user && ROLE_META[user.role]?.defaultPath) || '/dashboard';

  return (
    <Routes>
      <Route path="/" element={<PublicOnlyRoute><Home /></PublicOnlyRoute>} />
      <Route path="/home" element={<Home />} />
      <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
      <Route path="/admin-register" element={<PublicOnlyRoute><AdminRegister /></PublicOnlyRoute>} />

      <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route
          path="/register"
          element={
            hasPermission(user?.role, 'learners:manage') ? (
              <Suspense fallback={<LoadingState />}>
                <LearnerRegister />
              </Suspense>
            ) : (
              <Navigate to={landingPath} replace />
            )
          }
        />
        {ALL_MODULE_PATHS.map((path) => (
          <Route
            key={path}
            path={path}
            element={
              allowedPaths.has(path) ? (
                <Suspense fallback={<LoadingState />}>{renderPageForPath(path, user?.role)}</Suspense>
              ) : (
                <Navigate to={landingPath} replace />
              )
            }
          />
        ))}
        {/* Old bookmarks for removed features land on the dashboard. */}
        <Route path="/licence-tracking" element={<Navigate to={landingPath} replace />} />
        <Route path="/attendance" element={<Navigate to={landingPath} replace />} />
        <Route path="/my-attendance" element={<Navigate to={landingPath} replace />} />
        <Route path="/vehicles" element={<Navigate to="/fleet/overview" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
