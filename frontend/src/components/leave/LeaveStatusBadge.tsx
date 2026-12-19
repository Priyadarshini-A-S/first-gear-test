import type { LeaveStatus } from '../../types/leave';

export default function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  const styles: Record<LeaveStatus, string> = {
    Pending: 'bg-[#A9B7C6]/35 border-[#A9B7C6]/70 text-[#2D3A47]',
    Approved: 'bg-[#A8B58A]/35 border-[#A8B58A]/65 text-[#2D3A47]',
    Rejected: 'bg-[#F7C8D3]/60 border-[#B46A72]/45 text-[#2D3A47]',
    Cancelled: 'bg-slate-200/80 border-slate-300 text-slate-700',
  };

  const dots: Record<LeaveStatus, string> = {
    Pending: 'bg-[#2D3A47]/65',
    Approved: 'bg-emerald-700',
    Rejected: 'bg-[#B46A72]',
    Cancelled: 'bg-slate-500',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[status]}`} />
      {status}
    </span>
  );
}
