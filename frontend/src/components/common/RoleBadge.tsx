import { ROLE_META } from '../../config/roles';
import type { Role } from '../../types/auth';

interface RoleBadgeProps {
  role: Role;
}

export default function RoleBadge({ role }: RoleBadgeProps) {
  const info = ROLE_META[role];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${info.badgeClass}`}
    >
      {info.label}
    </span>
  );
}
