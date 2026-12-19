import AdminDashboardView from '../components/dashboard/AdminDashboardView';
import InstructorDashboardView from '../components/dashboard/InstructorDashboardView';
import LearnerDashboardView from '../components/dashboard/LearnerDashboardView';
import StaffDashboardView from '../components/dashboard/StaffDashboardView';
import { ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();

  switch (user?.role) {
    case ROLES.ADMIN:
      return <AdminDashboardView />;
    case ROLES.STAFF:
      return <StaffDashboardView />;
    case ROLES.INSTRUCTOR:
      return <InstructorDashboardView />;
    case ROLES.LEARNER:
      return <LearnerDashboardView />;
    default:
      return null;
  }
}
