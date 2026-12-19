import { Layers } from 'lucide-react';
import AdminDashboardView from '../components/dashboard/AdminDashboardView';
import StaffDashboardView from '../components/dashboard/StaffDashboardView';
import { ROLE_META, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();

  if (user?.role === ROLES.ADMIN) {
    return <AdminDashboardView />;
  }

  if (user?.role === ROLES.STAFF) {
    return <StaffDashboardView />;
  }

  const roleInfo = (user && ROLE_META[user.role]) || {
    label: user?.role || 'User',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    description: '',
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${roleInfo.badgeClass}`}
          >
            {roleInfo.label}
          </span>
        </div>

        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F172A]">
          Welcome back, {user?.name}
        </h2>

        {roleInfo.description && (
          <p className="mt-1.5 text-sm text-slate-500">{roleInfo.description}</p>
        )}

        <div className="mt-6 flex items-start gap-3.5 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#0D9488]">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-[#0F172A]">
              Workspace Shell Ready
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Module features for{' '}
              <span className="font-medium text-slate-700">
                your dashboard
              </span>{' '}
              will be added in later development stages.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
