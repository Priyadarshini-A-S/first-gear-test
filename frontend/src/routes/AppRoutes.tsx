import type { ReactElement, ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from '../components/layout/MainLayout';
import { NAVIGATION_BY_ROLE, getNavigationForRole } from '../config/navigation';
import { ROLE_META, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import AdminRegister from '../pages/AdminRegister';
import Bookings from '../pages/Bookings';
import Courses from '../pages/Courses';
import Dashboard from '../pages/Dashboard';
import Instructors from '../pages/Instructors';
import Learners from '../pages/Learners';
import LicenceTracking from '../pages/LicenceTracking';
import Login from '../pages/Login';
import ModulePlaceholder from '../pages/ModulePlaceholder';
import NotFound from '../pages/NotFound';
import Payments from '../pages/Payments';
import Settings from '../pages/Settings';
import Vehicles from '../pages/Vehicles';
import type { Role } from '../types/auth';

const ALL_MODULE_PATHS: string[] = Array.from(
  new Set(
    Object.values(NAVIGATION_BY_ROLE)
      .flat()
      .map((item) => item.path)
  )
);

function renderPageForPath(path: string, role?: Role): ReactElement {
  if (path === '/dashboard') {
    return <Dashboard />;
  }

  if (role === ROLES.ADMIN || role === ROLES.STAFF) {
    switch (path) {
      case '/learners':
        return <Learners />;
      case '/instructors':
        return <Instructors />;
      case '/courses':
        return <Courses />;
      case '/bookings':
        return <Bookings />;
      case '/vehicles':
        return <Vehicles />;
      case '/payments':
        return <Payments />;
      case '/licence-tracking':
        return <LicenceTracking />;
      case '/settings':
        return <Settings />;
      default:
        return <ModulePlaceholder />;
    }
  }

  return <ModulePlaceholder />;
}

interface RouteGuardProps {
  children: ReactNode;
}

function ProtectedRoute({ children }: RouteGuardProps) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function PublicOnlyRoute({ children }: RouteGuardProps) {
  const { isAuthenticated, user } = useAuth();
  if (isAuthenticated && user) {
    const landingPath = ROLE_META[user.role]?.defaultPath || '/dashboard';
    return <Navigate to={landingPath} replace />;
  }
  return <>{children}</>;
}

export default function AppRoutes() {
  const { user } = useAuth();
  const allowedPaths = new Set(
    getNavigationForRole(user?.role).map((item) => item.path)
  );
  const landingPath = (user && ROLE_META[user.role]?.defaultPath) || '/dashboard';

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/admin-register"
        element={
          <PublicOnlyRoute>
            <AdminRegister />
          </PublicOnlyRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to={landingPath} replace />} />

        {ALL_MODULE_PATHS.map((path) => (
          <Route
            key={path}
            path={path}
            element={
              allowedPaths.has(path) ? (
                renderPageForPath(path, user?.role)
              ) : (
                <Navigate to={landingPath} replace />
              )
            }
          />
        ))}

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
