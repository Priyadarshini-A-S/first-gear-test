import InstructorDashboardView from '../components/dashboard/InstructorDashboardView';
import LearnerDashboardView from '../components/dashboard/LearnerDashboardView';
import OfficeDashboardView from '../components/dashboard/OfficeDashboardView';
import { ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  switch (user?.role) {
    case ROLES.ADMIN:
    case ROLES.STAFF:
      return <OfficeDashboardView />;
    case ROLES.INSTRUCTOR:
      return <InstructorDashboardView />;
    case ROLES.LEARNER:
      return <LearnerDashboardView />;
    default:
      return null;
  }
}
