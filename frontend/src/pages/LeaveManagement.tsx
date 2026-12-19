import AdminLeaveView from '../components/leave/AdminLeaveView';
import InstructorLeaveView from '../components/leave/InstructorLeaveView';
import LearnerAbsenceView from '../components/leave/LearnerAbsenceView';
import StaffLeaveView from '../components/leave/StaffLeaveView';
import EmptyState from '../components/common/EmptyState';
import { ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function LeaveManagement() {
  const { user } = useAuth();

  if (user?.role === ROLES.ADMIN) {
    return <AdminLeaveView />;
  }
  if (user?.role === ROLES.INSTRUCTOR) {
    return <InstructorLeaveView />;
  }
  if (user?.role === ROLES.STAFF) {
    return <StaffLeaveView />;
  }
  if (user?.role === ROLES.LEARNER) {
    return <LearnerAbsenceView />;
  }

  return (
    <EmptyState
      title="Access Restricted"
      description="You do not have permission to access Leave Management."
    />
  );
}
