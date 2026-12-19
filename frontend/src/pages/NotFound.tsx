import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ROLE_META } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function NotFound() {
  const { user, isAuthenticated } = useAuth();
  const fallbackPath =
    isAuthenticated && user
      ? ROLE_META[user.role]?.defaultPath || '/dashboard'
      : '/login';

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-[#0D9488]">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0F172A]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to={fallbackPath}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{isAuthenticated ? 'Back to Dashboard' : 'Go to Login'}</span>
        </Link>
      </div>
    </div>
  );
}
