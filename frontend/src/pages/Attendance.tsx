import AdminAttendanceView from '../components/attendance/AdminAttendanceView';
import InstructorAttendanceView from '../components/attendance/InstructorAttendanceView';
import EmptyState from '../components/common/EmptyState';
import { hasPermission } from '../config/permissions';
import { ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function Attendance() {
  const { user } = useAuth();

  if (user?.role === ROLES.INSTRUCTOR) {
    return <InstructorAttendanceView />;
  }

  if (user && (user.role === ROLES.ADMIN || hasPermission(user.role, 'attendance:view'))) {
    return <AdminAttendanceView />;
  }

  return (
    <EmptyState
      title="Access Restricted"
      description="You do not have permission to view attendance management."
    />
  );
}
