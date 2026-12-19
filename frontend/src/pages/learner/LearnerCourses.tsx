import { useMemo } from 'react';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import type { BadgeTone } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  getEnrollmentsForLearner,
  getLearnerByUserId,
} from '../../data/csvQueries';
import type { CsvEnrollmentStatus } from '../../types/csv';

const STATUS_TONE: Record<CsvEnrollmentStatus, BadgeTone> = {
  ACTIVE: 'teal',
  COMPLETED: 'emerald',
  PAUSED: 'amber',
};

export default function LearnerCourses() {
  const { user } = useAuth();
  const learner = user ? getLearnerByUserId(user.id) : null;

  const enrollments = useMemo(
    () => (learner ? getEnrollmentsForLearner(learner.id) : []),
    [learner]
  );

  if (!learner) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Learner profile not found" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="My Courses"
        description="Your enrolled driving courses and lesson counts."
      />

      {enrollments.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <EmptyState
            title="No course enrollments"
            description="You are not enrolled in any courses yet."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {enrollments.map(({ enrollment, course, remainingLessons }) => {
            const pct = Math.round(
              (enrollment.completed_lessons /
                Math.max(enrollment.total_lessons, 1)) *
                100
            );
            return (
              <div
                key={enrollment.id}
                className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-[#0F172A]">
                      {course?.name || 'Course'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Enrolled on {enrollment.enrolled_at} ·{' '}
                      {course
                        ? `${course.vehicle_type} · ${course.lesson_duration} mins/lesson`
                        : ''}
                    </p>
                  </div>
                  <StatusBadge
                    label={enrollment.status}
                    tone={STATUS_TONE[enrollment.status]}
                    dot
                  />
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                  <div>
                    <p className="text-xs text-slate-400">Course Price</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                      ₹{course ? course.price.toLocaleString() : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Agreed Price</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                      ₹{enrollment.agreed_price.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Total Lessons</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                      {enrollment.total_lessons}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Completed</p>
                    <p className="mt-0.5 text-sm font-semibold text-emerald-700">
                      {enrollment.completed_lessons}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Remaining</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0D9488]">
                      {remainingLessons}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Lesson Progress</span>
                    <span className="font-medium text-[#0F172A]">{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#0D9488]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
